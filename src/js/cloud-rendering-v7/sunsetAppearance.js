/* Sunset appearance only: a cheap directional twilight palette and a stylized
   refracted disk, plus spherical Earth shadow for representative cloud positions.
   No observations or physical aerosol retrieval. No API requests. */
(function(root){
"use strict";
const D=Math.PI/180,R=6371,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const blend=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
// Geometric solar elevation at an approximate cloud column along the observer's view.
// Positive elevation relative to the cloud's Earth-limb is required for direct sunlight.
function cloudSun(alt,az,bearing,dist,height){
 const delta=Math.max(0,dist)/R,el=alt*D,azDiff=(az-bearing)*D;
 const local=Math.asin(clamp(Math.sin(el)*Math.cos(delta)+Math.cos(el)*Math.sin(delta)*Math.cos(azDiff),-1,1))/D;
 const dip=Math.acos(R/(R+Math.max(0,height)))/D;
 const limb=local+dip;
 return {local,dip,limb,visible:smooth(-.32,.32,limb)};
}
function cloudLight(alt,az,bearing,dist,height,haze=30,incoming=100){
 const q=cloudSun(alt,az,bearing,dist,height),day=smooth(-10,16,alt),warm=smooth(-10,-2,alt)*(1-smooth(5,24,alt));
 const daylight=blend([23,34,63],[138,156,182],day);
 const ambient=blend(daylight,[91,83,110],warm*.42);
 // Blue diffuse skylight remains after direct illumination is extinguished.
 // Redden the incident light near the cloud's tangent (not a calibrated spectrum).
 const effective=q.limb,reddening=(1-smooth(1,20,effective))*(.82+.18*clamp(haze/100));
 const directStops=[[-1,[255,74,95]],[.5,[255,113,82]],[2,[255,159,91]],[5,[255,201,138]],[10,[255,235,199]],[22,[255,251,241]]];
 let direct=directStops.at(-1)[1];
 if(effective<=directStops[0][0])direct=directStops[0][1];
 else for(let j=1;j<directStops.length;j++){if(effective<=directStops[j][0]){const a=directStops[j-1],b=directStops[j];direct=blend(a[1],b[1],(effective-a[0])/(b[0]-a[0]));break;}}
 direct=blend(direct,[255,107,81],reddening*clamp(haze/100)*.18);
 const strength=q.visible*clamp(incoming/100)*(.88+.12*smooth(0,9,effective));
 const aerial=skyRGB(alt,az,bearing,1.8,haze);
 const distanceHaze=smooth(15,190,dist)*(.19+.36*haze/100);
 return {q,ambient,direct,strength,aerial,haze:distanceHaze};
}
// Palette keys: zenith, diffuse horizon, westward horizon, elevated warm haze.
const palette=[
 [-18,[4,8,19],[8,13,28],[11,14,30],[10,14,31]],
 [-12,[7,13,34],[24,34,61],[77,42,58],[27,29,60]],
 [-8,[12,25,61],[49,63,101],[152,59,46],[70,55,99]],
 [-5,[18,38,83],[83,99,141],[228,85,40],[160,83,119]],
 [-3,[25,52,105],[112,129,163],[251,118,45],[216,120,140]],
 [-1,[32,65,123],[142,158,183],[255,155,64],[239,154,139]],
 [1,[38,79,143],[158,180,203],[255,188,90],[244,177,142]],
 [4,[40,98,173],[160,194,225],[255,210,137],[248,205,172]],
 [9,[33,109,194],[153,201,235],[250,228,184],[220,220,207]],
 [18,[29,111,225],[151,200,246],[219,233,238],[187,213,239]],
 [40,[29,111,225],[142,197,252],[176,211,247],[157,203,251]],
 [90,[29,111,225],[142,197,252],[176,211,247],[157,203,251]]
];
function palate(a){let i=palette.findIndex(p=>p[0]>=a);if(i<1)return palette[i===0?0:palette.length-1].slice(1);const l=palette[i-1],r=palette[i],t=(a-l[0])/(r[0]-l[0]);return l.slice(1).map((v,j)=>blend(v,r[j+1],t));}
function skyRGB(salt,saz,az,el,haze=30,cachedPalette=null){
 const [top,neutral,west,above]=cachedPalette||palate(salt),delta=Math.abs(((az-saz+540)%360)-180),a=Math.max(0,el);
 const h=clamp(haze/100),twilight=1-smooth(9,27,salt);
 const sunward=Math.exp(-.5*(delta/(36+14*h))**2);
 const nearHorizon=Math.exp(-a/(8+7*h)),diffuse=Math.exp(-a/16);
 let rgb=blend(top,neutral,diffuse);
 // Broad warm band remains confined to the solar sector and low elevations.
 const glow=blend(west,above,smooth(0,12,a));
 rgb=blend(rgb,glow,sunward*nearHorizon*(.25+.75*twilight));
 const pinkBand=Math.exp(-.5*((a-10)/9)**2)*smooth(-11,-3,salt)*(1-smooth(0,8,salt))*Math.exp(-.5*(delta/55)**2);
 rgb=blend(rgb,[217,112,143],pinkBand*.32);
 // Narrow bright aureole when the sun is up; below horizon, no false drawn solar disk.
 const core=Math.exp(-.5*((delta/9)**2+((a-salt)/5.5)**2))*smooth(-1.3,1,salt)*(1-smooth(15,55,salt));
 rgb=blend(rgb,[255,224,153],core*.48);
 // Opposite-side twilight arch, visually modest.
 const anti=Math.exp(-.5*((delta-155)/35)**2)*Math.exp(-.5*((a-8)/5)**2)*smooth(-9,-1,salt)*(1-smooth(2,8,salt));
 return blend(rgb,[174,117,148],anti*.22);
}
function refracted(alt){
 // Standard refraction approximation near horizon; below -1.2° the disk is unavailable.
 if(alt< -1.2)return alt+.55;
 if(alt>89)return alt;
 const r=1.02/Math.tan((alt+10.3/(alt+5.11))*D)/60;
 return alt+clamp(r,0,.7);
}
function projectedY(el){return 1-(el>=1?Math.sqrt(el/85):el/Math.sqrt(85));}
function renderSky(canvas,sun,haze=30,ocean=true){
 const w=canvas.width,h=canvas.height,skyH=Math.round(h*(ocean?.91:1)),ctx=canvas.getContext("2d"),im=ctx.createImageData(w,h),p=palate(sun.altitude);
 for(let y=0;y<skyH;y++){const v=1-(y+.5)/skyH,el=v<1/Math.sqrt(85)?v*Math.sqrt(85):85*v*v;
  for(let x=0;x<w;x++){const az=55+(x+.5)/w*250,rgb=skyRGB(sun.altitude,sun.azimuth,az,el,haze,p),i=(y*w+x)*4;im.data.set([rgb[0],rgb[1],rgb[2],255],i);}}
 // Sea is a deliberately simple illustrative horizon and reflection.
 if(ocean)for(let y=skyH;y<h;y++){const f=(y-skyH)/Math.max(1,h-skyH);
  for(let x=0;x<w;x++){const az=55+(x+.5)/w*250,near=Math.exp(-.5*((az-sun.azimuth)/(4+8*f))**2),g=skyRGB(sun.altitude,sun.azimuth,az,0,haze,p),dark=.26+.12*(1-f),spark=near*(.12+.05*Math.sin(x*1.7+y*2.7))*(1-smooth(1,12,-sun.altitude));
   const i=(y*w+x)*4;for(let k=0;k<3;k++)im.data[i+k]=g[k]*(dark+spark);im.data[i+3]=255;}}
 ctx.putImageData(im,0,0);
 const app=refracted(sun.altitude),sx=(sun.azimuth-55)/250*w,sy=projectedY(app)*skyH,r=Math.max(3.2,w*.0080);
 // Disk radius stylized for this wide-panorama display. Horizon clips the visible segment.
 if(sun.altitude>=-1.25&&sx>=-r&&sx<=w+r&&sy-r<skyH&&sy+r>0){
  ctx.save();ctx.beginPath();ctx.rect(0,0,w,skyH);ctx.clip();
  const a=smooth(-.85,8,sun.altitude),c=blend([255,106,38],[255,254,214],a);
  const glow=ctx.createRadialGradient(sx,sy,r*.3,sx,sy,r*3.5);
  glow.addColorStop(0,"rgba(255,190,96,.44)");glow.addColorStop(1,"rgba(255,180,80,0)");
  ctx.fillStyle=glow;ctx.fillRect(sx-r*3.5,sy-r*3.5,r*7,r*7);
  ctx.fillStyle="rgb("+c.map(Math.round).join(",")+")";ctx.beginPath();ctx.ellipse(sx,sy,r,r*mix(.72,1,smooth(0,6,sun.altitude)),0,0,Math.PI*2);ctx.fill();ctx.restore();
 }
 return skyH;
}
root.SunsetAppearance={cloudSun,cloudLight,skyRGB,refracted,projectedY,renderSky};
})(typeof window!=="undefined"?window:globalThis);
