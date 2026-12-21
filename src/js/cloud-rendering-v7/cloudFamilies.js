/* Heuristic visual morphology. No meteorological probabilities or network. */
(function(root){
"use strict";
const finite=v=>typeof v==="number"&&Number.isFinite(v), clamp=x=>Math.max(0,Math.min(1,x)), unit=(x,a,b)=>clamp((x-a)/(b-a));
const counts={cumulus:7,bank:4,cirrus:4,congestus:5,stratocumulus:7,stratus:4,altocumulus:5,altostratus:4,cirrus_fibrous:5,cirrostratus:4,cirrocumulus:3,nimbostratus:4,cumulonimbus:4};
const names={cumulus:"Cumulus",bank:"Cloud bank",cirrus:"Cirrus",congestus:"Developing cumulus",stratocumulus:"Stratocumulus",stratus:"Stratus",altocumulus:"Altocumulus",altostratus:"Altostratus",cirrus_fibrous:"Fibrous cirrus",cirrostratus:"Cirrostratus",cirrocumulus:"Cirrocumulus",nimbostratus:"Nimbostratus",cumulonimbus:"Cumulonimbus"};
const legacy=[{cirrus:1},{bank:1},{cumulus:1},{bank:1}];
function normalize(m){const sum=Object.values(m).reduce((a,b)=>a+b,0);return Object.fromEntries(Object.entries(m).filter(([k,v])=>v>0).map(([k,v])=>[k,v/sum]));}
function infer(w,profile=false){
 const l=finite(w.cloudCoverLow)?unit(w.cloudCoverLow,0,100):null,m=finite(w.cloudCoverMid)?unit(w.cloudCoverMid,0,100):null,h=finite(w.cloudCoverHigh)?unit(w.cloudCoverHigh,0,100):null;
 const wc=finite(w.weatherCode)?w.weatherCode:null, rh=finite(w.relativeHumidity)?w.relativeHumidity:null, vis=finite(w.visibility)?w.visibility:null;
 const spread=finite(w.airTemperature)&&finite(w.dewPoint)?Math.max(0,w.airTemperature-w.dewPoint):null;
 const fog=wc===45||wc===48,thunder=wc!==null&&wc>=95&&wc<=99;
 const showers=wc!==null&&[80,81,82,85,86].includes(wc)||finite(w.showers)&&w.showers>0;
 const wet=wc!==null&&[51,53,55,56,57,61,63,65,66,67,71,73,75,77].includes(wc)||finite(w.rain)&&w.rain>0;
 const lowCloud=l??.5,midCloud=m??.5,highCloud=h??.5;
 const nearSat=rh!==null&&spread!==null?unit(rh,85,100)*(1-unit(spread,0,4)):0;
 const obscured=vis!==null?1-unit(vis,1000,10000):0;
 const stratus=fog?2.8:nearSat*obscured*1.6;
 const rh925=profile&&finite(w.rh925)?unit(w.rh925,70,100):0;
 const rh850=profile&&finite(w.rh850)?unit(w.rh850,70,100):0;
 const rh700=profile&&finite(w.rh700)?unit(w.rh700,70,100):0;
 const layers=[
 normalize({cirrus:.6*(1-highCloud)+.16,cirrus_fibrous:.8*(1-highCloud)+.12,cirrostratus:.12+1.6*highCloud**2,cirrocumulus:.012+.028*(1-highCloud)}),
 normalize({altocumulus:.25+1.3*(1-midCloud),altostratus:.15+1.7*midCloud**2+rh700*.30,nimbostratus:wet?1.8*midCloud*lowCloud:0}),
 normalize({cumulus:.1+1.8*(1-lowCloud)**2,congestus:showers?2:thunder?.4:.10,stratocumulus:.25+1.7*lowCloud+rh925*.35,stratus:.08+stratus+lowCloud**3*.65+rh925*(1-rh850)*.35,nimbostratus:wet?2.5*lowCloud*(.35+midCloud):0,cumulonimbus:thunder?6:0}),
 normalize({bank:.6,stratus:.7+stratus,stratocumulus:.6,nimbostratus:wet?.8:0})
 ];
 return {layers,unknown:[h===null,m===null,l===null],evidence:{weatherCode:wc,relativeHumidity:rh,visibility:vis,dewPointSpread:spread,fog,showers,wet,thunder,profile:!!profile,profileFields:[w.rh925,w.rh850,w.rh700].filter(finite).length},method:"uncalibrated visual mixture"};
}
function select(m,u){let a=0,tail=null;for(const [k,v]of Object.entries(m)){tail=k;a+=v;if(u<a)return k;}return tail;}
root.CloudFamilies={counts,names,legacy,infer,select};
})(typeof window!=="undefined"?window:globalThis);
