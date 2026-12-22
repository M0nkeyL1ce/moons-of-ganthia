// ---- Ganthian sky core (pure math) ----
const DEG = Math.PI/180;
const YEAR = 400, EPS = 23.4*DEG;
const A_KM = 2.30e6, PERI_KM = 1.78e5, ECC = 1 - PERI_KM/A_KM, MOON_R = 806; // 1/10 the volume of Earth's Moon (1737 km × 0.1^(1/3))
// the planet's radius is MapMaker's world sphere: 69 miles to a degree (pipeline/earth/frame.py WORLD_R_MI), 6,362.4 km
const R_PLANET = 69*180/Math.PI*1.609344, R_SUN = 696000, D_SUN = 1.5e8;
const MOONS = [
  {key:'black',  name:'Black',  month:'Blackmoon',  school:'Necromancy',    color:[52,47,62],   rim:[160,140,205], inc:43.6471, sgn: 1, present:true},
  {key:'blue',   name:'Blue',   month:'Bluemoon',   school:'Transmutation', color:[86,148,240], inc:18, sgn:-1, present:true},
  {key:'green',  name:'Green',  month:'Greenmoon',  school:'Conjuration',   color:[92,196,112], inc:40, sgn: 1, present:true},
  {key:'gold',   name:'Gold',   month:'Goldmoon',   school:'Abjuration',    color:[243,200,80], inc:75, sgn:-1, present:true},
  {key:'fifth',  name:/*@dm*/'Amber'/*@end*//*@player 'Fifth'*/,  month:'Fifthmoon',  school:/*@dm*/'Chronomancy'/*@end*//*@player '(lost)'*/,        color:[255,150,50], inc:30, sgn: 1, present:false},
  {key:'red',    name:'Red',    month:'Redmoon',    school:'Evocation',     color:[236,78,64],  inc:58.0807, sgn:-1, present:true},
  {key:'silver', name:'Silver', month:'Silvermoon', school:'Enchantment',   color:[202,206,216],inc:55, sgn: 1, present:true},
  {key:'eighth', name:'Bronze', month:'Eighthmoon', school:'(shattered)',   color:[184,135,74], inc:47, sgn:-1, present:false},
  {key:'white',  name:'White',  month:'Whitemoon',  school:'Divination',    color:[246,243,234],inc:12, sgn: 1, present:true},
  {key:'violet', name:'Violet', month:'Violetmoon', school:'Illusion',      color:[166,112,242],inc:80, sgn:-1, present:true},
];
function sunLon(t){ return (270 + 0.9*t)*DEG; }
function cross(a,b){ return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]; }
function dot(a,b){ return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]; }
function norm(a){ const l=Math.hypot(a[0],a[1],a[2]); return [a[0]/l,a[1]/l,a[2]/l]; }
function makeOrbit(lp, incDeg, sgn){
  const P=[Math.cos(lp),Math.sin(lp),0], i=incDeg*DEG*sgn;
  const N=[Math.sin(i)*P[1], -Math.sin(i)*P[0], Math.cos(i)];
  return {P, Q:cross(N,P)};
}
// Each month is named for the moon closest through all of it, the 1st to the 40th. The moons share one orbit
// size, so the closest moon changes halfway between two closest passes: each pass sits mid-month, at the
// start of the 21st (day 20.0), and the hand-overs fall on the 1st.
const PASS_DAY = 20;
MOONS.forEach((m,k)=>{ m.tp = 40*k + PASS_DAY; Object.assign(m, makeOrbit(sunLon(m.tp)+Math.PI, m.inc, m.sgn)); });
function kepler(M,e){ let E = M + e*Math.sin(M); for(let n=0;n<8;n++){ E -= (E - e*Math.sin(E) - M)/(1 - e*Math.cos(E)); } return E; }
function orbitPos(o, tp, t, e=ECC, a=A_KM){
  let M = 2*Math.PI*((t-tp)/YEAR); M = Math.atan2(Math.sin(M),Math.cos(M));
  const E = kepler(M,e), x = a*(Math.cos(E)-e), y = a*Math.sqrt(1-e*e)*Math.sin(E);
  return [o.P[0]*x+o.Q[0]*y, o.P[1]*x+o.Q[1]*y, o.P[2]*x+o.Q[2]*y];
}
function sunVec(t){ const l=sunLon(t); return [Math.cos(l),Math.sin(l),0]; }
const cE=Math.cos(EPS), sE=Math.sin(EPS);
function eclToEq(v){ return [v[0], v[1]*cE - v[2]*sE, v[1]*sE + v[2]*cE]; }
function lst(t){ return (90 + 360.9*t)*DEG; }
// World positions follow MapMaker (the wonderdraft-pipeline atlas): CRS84 degrees, longitude 0 on Rega's meridian.
// lst() is the sidereal time on Dirole's meridian, so longitudes inside the viewer count from Dirole;
// add DIROLE_LON for MapMaker's. Dirole's position is its point in MapMaker's master_data/settlements.geojson.
const DIROLE_LAT = 41.474664, DIROLE_LON = 4.215117;
function toMapLon(lon){ return ((lon + DIROLE_LON + 180) % 360 + 360) % 360 - 180; }
function fromMapLon(lon){ return ((lon - DIROLE_LON + 180) % 360 + 360) % 360 - 180; }
// lonDeg: the observer's longitude east of Dirole's meridian (0 = Dirole's)
function frame(t, latDeg, lonDeg=0){ const th=lst(t)+lonDeg*DEG, ph=latDeg*DEG; return {ct:Math.cos(th), st:Math.sin(th), cp:Math.cos(ph), sp:Math.sin(ph)}; }
// equatorial -> local [East, North, Up]
function eqToLocal(v, F){
  const f0 = v[0]*F.ct + v[1]*F.st, f1 = -v[0]*F.st + v[1]*F.ct, f2 = v[2];
  return [f1, -F.sp*f0 + F.cp*f2, F.cp*f0 + F.sp*f2];
}
function altAz(L){ return {alt:Math.asin(Math.max(-1,Math.min(1,L[2])))/DEG, az:((Math.atan2(L[0],L[1])/DEG)+360)%360}; }
// area two discs of radii r1, r2 share when their centers are d apart (small angles, so flat)
function discOverlap(r1, r2, d){
  if(d >= r1 + r2) return 0;
  if(d <= Math.abs(r1 - r2)) return Math.PI*Math.min(r1, r2)**2;
  const a = Math.acos(Math.max(-1, Math.min(1, (d*d + r1*r1 - r2*r2)/(2*d*r1)))), b = Math.acos(Math.max(-1, Math.min(1, (d*d + r2*r2 - r1*r1)/(2*d*r2))));
  return r1*r1*a + r2*r2*b - 0.5*Math.sqrt(Math.max(0, (-d + r1 + r2)*(d + r1 - r2)*(d - r1 + r2)*(d + r1 + r2)));
}
// 19 points spread evenly over a disc of radius 1 (center, then rings holding equal areas)
const DISC_SAMPLES = [[0,0], ...[...Array(6)].map((_,i)=>[0.459*Math.cos(i*Math.PI/3), 0.459*Math.sin(i*Math.PI/3)]),
  ...[...Array(12)].map((_,i)=>[0.827*Math.cos((i+.5)*Math.PI/6), 0.827*Math.sin((i+.5)*Math.PI/6)])];
// shadow factor 0..1 (1 = fully lit): the share of the sun's disc the planet leaves uncovered, seen from
// points across the moon's face and averaged. Behind the end of the umbra (1.39M km) the planet can no
// longer cover the whole sun, so a moon there dims only a little (about 10% at 4.4M km).
function shadowFactor(rvec, S, bodyR=MOON_R, planetR=R_PLANET, sunR=R_SUN, sunD=D_SUN){
  const z = -dot(rvec, S); if(z <= 0) return 1;                     // distance behind the planet along the shadow's axis
  const x0 = Math.hypot(rvec[0] + S[0]*z, rvec[1] + S[1]*z, rvec[2] + S[2]*z);   // and off the axis
  if(x0 >= planetR + z*(sunR + planetR)/sunD + bodyR) return 1;    // clear of the penumbra
  const rs = sunR/(sunD + z), rp = planetR/z, sun = Math.PI*rs*rs;
  let lit = 0;
  for(const [a, b] of DISC_SAMPLES){ const x = Math.hypot(x0 + a*bodyR, b*bodyR); lit += 1 - discOverlap(rs, rp, x/z + x/(sunD + z))/sun; }
  return Math.max(0, Math.min(1, lit/DISC_SAMPLES.length));
}
// An eclipse a person could notice: Espenak finds penumbral shading visible to the eye only once two-thirds
// of the Moon's disc is inside the penumbra. ECLIPSE_SEEN is how much light Earth's Moon keeps at that point,
// by the same model; a moon dimmer than that is shown as in eclipse.
const ECLIPSE_SEEN = (()=>{ const R_E = 6371, D_M = 384400, R_M = 1737, R_S = 696000, D_S = 1.496e8;
  const pen = R_E + D_M*(R_S + R_E)/D_S;
  return shadowFactor([-D_M, pen + R_M - (2/3)*(2*R_M), 0], [1,0,0], R_M, R_E, R_S, D_S); })();
function moonState(m, t){
  const r = orbitPos(m, m.tp, t), d=Math.hypot(r[0],r[1],r[2]), S=sunVec(t);
  const u=[r[0]/d,r[1]/d,r[2]/d], cosPhi = -dot(S,u);
  return {r, d, u, cosPhi, frac:(1+cosPhi)/2, shadow:shadowFactor(r,S)};
}
function smooth(a,b,x){ x=Math.max(0,Math.min(1,(x-a)/(b-a))); return x*x*(3-2*x); }
// the point on the ground directly under an equatorial direction at time t (longitude from Dirole's meridian)
function subPoint(eqv, t){
  const th = lst(t), f0 = eqv[0]*Math.cos(th) + eqv[1]*Math.sin(th), f1 = -eqv[0]*Math.sin(th) + eqv[1]*Math.cos(th);
  return {lat: Math.asin(Math.max(-1,Math.min(1,eqv[2])))/DEG, lon: Math.atan2(f1, f0)/DEG};
}
// Ley line: the track of points directly under a moon during its five closest days (noon on the 18th to noon on the 23rd of its month).
// Each point has its time t, its width wMi (1 mile at the start and end of the window, widest at closest approach,
// following the moon's apparent size) and an opacity a that fades the line over the last half-day at each end.
// per is the point under the moon at closest approach.
function leyTrack(m){
  const dEdge = moonState(m, m.tp-2.5).d, wFull = dEdge/moonState(m, m.tp-2.0).d;
  const pts=[]; for(let t=m.tp-2.5; t<=m.tp+2.5+1e-9; t+=0.008){ const s=moonState(m,t); const q=subPoint(eclToEq(s.u), t); q.t = t; q.wMi = dEdge/s.d; q.a = smooth(1, wFull, q.wMi); pts.push(q); }
  const per = subPoint(eclToEq(moonState(m,m.tp).u), m.tp);
  return {pts, per, wMax: dEdge/moonState(m,m.tp).d};
}
// Ley power: how strongly the ley lines bear on a place. MapMaker's rule (its docs/ley-power.md, config/ley_power.json):
//   power = sum over lines of s/max(d, w/2)^2, in 1/mi, with d the great-circle miles to the line, w its width there and
//   s = w times the line's fade. 1.0 is the power a mile from a one-mile-wide line at full strength; 4/w is standing on it.
const R_PLANET_MI = R_PLANET/1.609344;
function llUnit(lat, lon){ const c = Math.cos(lat*DEG); return [c*Math.cos(lon*DEG), c*Math.sin(lon*DEG), Math.sin(lat*DEG)]; }
// a line's track as great-circle arcs, ready for nearest-point tests
function leyArcs(track){
  const P = track.pts, V = P.map(q=>llUnit(q.lat, q.lon));
  return V.slice(1).map((B,i)=>{ const A = V[i], n = norm(cross(A,B));
    return {A, B, n, u:cross(n,A), v:cross(B,n), th:Math.acos(Math.min(1, dot(A,B))), mid:norm([A[0]+B[0], A[1]+B[1], A[2]+B[2]]), w0:P[i].wMi, w1:P[i+1].wMi, a0:P[i].a, a1:P[i+1].a}; });
}
// one line's power at the unit vector p. soft (miles) rounds off the peak on the line, for pictures too coarse to show it
function leyLinePower(arcs, p, soft=0){
  let best = -2, arc = null, f = 0;                         // best: cosine of the distance to the nearest point so far
  for(const s of arcs){
    const x = dot(p, s.u); let c, g;
    if(x >= 0 && dot(p, s.v) >= 0){ const h = dot(p, s.n); c = Math.sqrt(Math.max(0, 1 - h*h)); g = -1; }
    else { const cA = dot(p, s.A), cB = dot(p, s.B); if(cA >= cB){ c = cA; g = 0; } else { c = cB; g = 1; } }
    if(c > best){ best = c; arc = s; f = g; }
  }
  // the sine keeps short distances exact where a cosine near 1 cannot
  let d; if(f < 0){ d = Math.asin(Math.min(1, Math.abs(dot(p, arc.n)))); f = Math.min(1, Math.atan2(dot(p, arc.u), dot(p, arc.A))/arc.th); }
  else { const e = f ? arc.B : arc.A; d = 2*Math.asin(Math.min(1, Math.hypot(p[0]-e[0], p[1]-e[1], p[2]-e[2])/2)); }
  const mi = d*R_PLANET_MI, w = arc.w0 + (arc.w1 - arc.w0)*f, a = arc.a0 + (arc.a1 - arc.a0)*f, m = Math.max(mi, w/2);
  return w*a/(m*m + soft*soft);
}
// one line's power over the whole world, on an equirectangular grid w by h (cell centres, north row first).
// Each 8 by 8 block of cells is tested only against the arcs that could be nearest to something in it.
function leyGrid(arcs, w, h, soft){
  const out = new Float32Array(w*h), N = 8, P = new Array(N*N);
  for(let j0=0; j0<h; j0+=N) for(let i0=0; i0<w; i0+=N){
    const nj = Math.min(N, h-j0), ni = Math.min(N, w-i0), at = (i,j)=>llUnit(90 - (j0+j+.5)*180/h, -180 + (i0+i+.5)*360/w);
    const c = at((ni-1)/2, (nj-1)/2); let k = 0, far = 1;
    for(let j=0;j<nj;j++) for(let i=0;i<ni;i++){ const p = P[k++] = at(i,j); far = Math.min(far, dot(p,c)); }
    const dist = arcs.map(s=>Math.acos(Math.max(-1, Math.min(1, dot(c, s.mid))))); let lim = 9;
    arcs.forEach((s,q)=>{ lim = Math.min(lim, dist[q] + s.th/2); }); lim += 2*Math.acos(far) + 1e-6;
    const near = arcs.filter((s,q)=>dist[q] - s.th/2 <= lim);
    k = 0; for(let j=0;j<nj;j++) for(let i=0;i<ni;i++) out[(j0+j)*w + i0+i] = leyLinePower(near, P[k++], soft);
  }
  return out;
}
/*@dm*/// Amber Moon: on a ~1,000-year orbit around the sun (semi-major axis 100× Ganthia's), modelled as a real orbit.
// Solved so that (a) it was full, opposite the sun, when Sinclair saw it on the 39th of Greenmoon 9179, and
// (b) on its natural path (no Moon Lure pulls) it passes 178,000 km from the planet's centre, directly over Dirole
// (41.47°N, MapMaker's position) at 3:54 PM on the 40th of Violetmoon, just before sunset. Re-solve with tools/solve.js. Relative speed 31.4 km/s. Planet gravity is ignored
// (it bends the path by well under a degree).
const AMBER = { key:'amber', name:'Amber', month:'Fifthmoon', school:'Chronomancy', color:[255,150,50] };
const AMBER_TC = 399.6628, AMBER_RP0 = 1.78e5, AMBER_SPEED = 31.440, AMBER_V = AMBER_SPEED*86400; // km per day
const CONTACT_KM = R_PLANET + MOON_R;   // centres this close = the moons touch the ground
// Moon Lure: the net lure total bends the pass inward. 0 = natural 178,000 km miss; 30 = grazing impact; above 30 = a deeper hit.
function amberMiss(L){ return L <= 30 ? CONTACT_KM + (AMBER_RP0 - CONTACT_KM)*(1 - L/30) : Math.max(0, CONTACT_KM*(1 - (L-30)/4)); }
function amberImpactT(lure){ const m = amberMiss(lure); return m <= CONTACT_KM + 1e-6 ? AMBER_TC - Math.sqrt(Math.max(0, CONTACT_KM*CONTACT_KM - m*m))/AMBER_V : null; }
const amberV = [0.15231991948923207, 0.9883312410962197, -1.868714809913795e-17];   // direction of travel relative to Ganthia (ecliptic frame)
const amberB = [0.6375001374477498, -0.09825543677073684, 0.7641593053147308];   // Dirole's zenith at the moment of closest approach
function amberT(t, year){ return t + (year - 9179)*YEAR; }        // the pass belongs to 9179; later years see it receding
// sun-centred orbit, integrated once, stored as position relative to Ganthia every half day from 9179 day 0 to 9180 day 400
const AMB_TAB = (()=>{
  const DAYS = 86400, vp = 2*Math.PI*D_SUN/(YEAR*DAYS), GM = vp*vp*D_SUN;
  const P = t=>{ const S=sunVec(t); return [-S[0]*D_SUN, -S[1]*D_SUN, -S[2]*D_SUN]; };
  const Vp = t=>{ const th = sunLon(t)+Math.PI; return [-Math.sin(th)*vp, Math.cos(th)*vp, 0]; };
  const acc = r=>{ const d=Math.hypot(r[0],r[1],r[2]), k=-GM/(d*d*d); return [r[0]*k, r[1]*k, r[2]*k]; };
  const p0 = P(AMBER_TC), vP = Vp(AMBER_TC);
  const r0 = [p0[0]+amberB[0]*AMBER_RP0, p0[1]+amberB[1]*AMBER_RP0, p0[2]+amberB[2]*AMBER_RP0];
  const v0 = [vP[0]+amberV[0]*AMBER_SPEED, vP[1]+amberV[1]*AMBER_SPEED, vP[2]+amberV[2]*AMBER_SPEED];
  const STEP = 0.5, N = 1600, tab = new Array(N+1);
  function run(dir){
    let r = r0.slice(), v = v0.slice(), t = AMBER_TC; const sub = 10, h = dir*STEP/sub*DAYS;
    // first, step to the nearest grid time
    const tg = dir>0 ? Math.ceil(t/STEP)*STEP : Math.floor(t/STEP)*STEP;
    const rk = (dt)=>{ const a1=acc(r), r2=r.map((x,j)=>x+v[j]*dt/2), v2=v.map((x,j)=>x+a1[j]*dt/2), a2=acc(r2), r3=r.map((x,j)=>x+v2[j]*dt/2), v3=v.map((x,j)=>x+a2[j]*dt/2), a3=acc(r3), r4=r.map((x,j)=>x+v3[j]*dt), v4=v.map((x,j)=>x+a3[j]*dt), a4=acc(r4);
      r = r.map((x,j)=>x+dt/6*(v[j]+2*v2[j]+2*v3[j]+v4[j])); v = v.map((x,j)=>x+dt/6*(a1[j]+2*a2[j]+2*a3[j]+a4[j])); };
    rk((tg - t)*DAYS); t = tg;
    while(t >= 0 && t <= N*STEP){ const i = Math.round(t/STEP), p = P(t); tab[i] = [r[0]-p[0], r[1]-p[1], r[2]-p[2]]; for(let k=0;k<sub;k++) rk(h); t += dir*STEP; }
  }
  run(-1); run(1);
  return tab;
})();
function amberFar(tt){ const x = Math.max(0, Math.min(1600*0.5 - 1e-6, tt))/0.5, i = Math.floor(x), f = x - i, a = AMB_TAB[i], b = AMB_TAB[i+1]; return [a[0]+(b[0]-a[0])*f, a[1]+(b[1]-a[1])*f, a[2]+(b[2]-a[2])*f]; }
function amberNear(tt, lure){ const m = amberMiss(lure), dt = (tt - AMBER_TC)*AMBER_V; return [amberB[0]*m + amberV[0]*dt, amberB[1]*m + amberV[1]*dt, amberB[2]*m + amberV[2]*dt]; }
// within 3 days of the pass a straight line is exact enough (and carries the Moon Lure offset); beyond 4 days use the orbit
function amberPosAt(tt, lure=0){ const g = Math.abs(tt - AMBER_TC); if(g <= 3) return amberNear(tt, lure); if(g >= 4) return amberFar(tt);
  const w = g - 3, n = amberNear(tt, lure), f = amberFar(tt); return [n[0]+(f[0]-n[0])*w, n[1]+(f[1]-n[1])*w, n[2]+(f[2]-n[2])*w]; }
function amberPos(t, year, lure){ const ti = amberImpactT(lure), tt = amberT(t, year); return amberPosAt(ti !== null && tt > ti ? ti : tt, lure); }
// year: the calendar year (the pass is in 9179); lure: the net Moon Lure total
function amberState(t, year=9179, lure=0){
  const r = amberPos(t, year, lure), d = Math.hypot(r[0],r[1],r[2]), u=[r[0]/d,r[1]/d,r[2]/d], S = sunVec(t), cosPhi = -dot(S,u);
  const ti = amberImpactT(lure);
  return {r, d, u, cosPhi, frac:(1+cosPhi)/2, shadow:shadowFactor(r,S), impact: ti !== null && amberT(t, year) >= ti, tImpact: ti};
}
/*@end*/// apparent magnitude, scaled from Earth's full Moon (-12.7) at the same apparent size and albedo
const ALBEDO = {black:.25, blue:.9, green:.9, gold:1.4, red:.8, silver:1.8, white:2.5, violet:.75/*@dm*/, amber:0.67/*@end*/};
function moonMag(m, s, t){
/*@dm*/  // sunlight falls off with the body's distance from the sun as well as its distance from Ganthia
/*@end*/  let sunTerm = 0;
/*@dm*/  if(m.key==='amber'){ const S = sunVec(t), h = [s.r[0]-S[0]*D_SUN, s.r[1]-S[1]*D_SUN, s.r[2]-S[2]*D_SUN]; sunTerm = 5*Math.log10(Math.hypot(h[0],h[1],h[2])/D_SUN); }
/*@end*/  return -12.7 + 5*Math.log10(s.d/1.78e5) + sunTerm - 2.5*Math.log10(Math.max(0.005, s.frac*s.shadow*(ALBEDO[m.key]||1)));
}
const UMBRA_LEN = R_PLANET*D_SUN/(R_SUN-R_PLANET);
if (typeof module!=='undefined') module.exports={/*@dm*/AMBER,AMBER_TC,AMBER_SPEED,CONTACT_KM,amberMiss,amberImpactT,amberPosAt,amberPos,amberState,/*@end*/moonMag,ALBEDO,ECLIPSE_SEEN,shadowFactor,PASS_DAY,PERI_KM,makeOrbit,sunLon,MOONS,moonState,sunVec,eclToEq,frame,eqToLocal,altAz,YEAR,ECC,A_KM,orbitPos,DEG,lst,subPoint,leyTrack,llUnit,leyArcs,leyLinePower,leyGrid,smooth,DIROLE_LAT,DIROLE_LON,toMapLon,fromMapLon,R_PLANET};
