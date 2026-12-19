const C=require('../src/core.js');const DEG=Math.PI/180;
// the Amber Moon now lives in src/core.js (DM-only code that Node still loads)
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const state={lure:0,year:9179,t:0};
const A={amberState:t=>C.amberState(t,state.year,state.lure), amberMag:s=>C.moonMag({key:'amber'},s,state.t)};
const tab=require('fs').readFileSync(require('path').join(__dirname,'../src/core.js'),'utf8'); console.log('table holes:', new Function(tab.replace(/if \(typeof module[\s\S]*$/,'')+';return AMB_TAB;')().filter(x=>!x).length,'of',1601);
const where=(t)=>{const s=A.amberState(t);const L=C.eqToLocal(C.eclToEq(s.u),C.frame(t,C.DIROLE_LAT));return {s,aa:C.altAz(L)};};
for(const [lab,t,y] of [['1st Black',0.9,9179],['39th Green 10:13PM',118.926,9179],['1st Red 9PM',200.875,9179],['1st Silver 8PM',240.83,9179],['1st White 6PM',320.75,9179],['1st Violet 6PM',360.75,9179],['20th Violet 6PM',379.75,9179],['38th Violet 5PM',397.71,9179],['40th 2PM',399.583,9179],['40th 4PM',399.666,9179],['40th 5PM',399.708,9179],['40th 8PM',399.833,9179],['1st Black 9180 6AM',0.25,9180],['10th Black 9180',9.9,9180]]){
  state.year=y; state.t=t; const {s,aa}=where(t); const el=Math.acos(dot(C.sunVec(t),s.u))/DEG;
  console.log(lab.padEnd(20),(s.d<1e7?(s.d/1e3).toFixed(0)+'k':(s.d/1e6).toFixed(0)+'M').padStart(6),'km lit',(s.frac*100|0).toString().padStart(3)+'%',el.toFixed(0).padStart(4)+'° from sun  alt',aa.alt.toFixed(0).padStart(4),'az',aa.az.toFixed(0).padStart(4),' mag',A.amberMag(s).toFixed(1));
}
