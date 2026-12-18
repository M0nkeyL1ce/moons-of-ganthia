// Export the ley lines as GeoJSON for MapMaker (the wonderdraft-pipeline atlas).
//   node tools/export_ley.js [out.geojson]      default: exports/ley_lines.geojson
// Coordinates are MapMaker's: CRS84 degrees, longitude 0 on Rega's meridian (src/core.js toMapLon).
// The tracks come from the same code that draws the map in the viewer (leyTrack in src/core.js), and the
// viewer models them as the same every year, so one export serves every year.
//
// One feature per moon in the sky:
//   MultiLineString, split where it crosses 180°. Each part has matching per-point arrays in
//   properties.parts[i]: t (day of the year, 0-400, fractional), width_mi (the line's width there) and
//   alpha (0-1, the fade at each end of the window).
// One Point feature per moon: the ground point under it at closest approach (the dot on the viewer's map).
const fs = require('fs'), path = require('path');
const C = require('../src/core.js');

const out = process.argv[2] || path.join(__dirname, '..', 'exports', 'ley_lines.geojson');
const r6 = v => Math.round(v*1e6)/1e6, r4 = v => Math.round(v*1e4)/1e4;
const hex = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');

// split a track where it crosses 180°, adding the crossing point to both sides
function split(pts){
  const parts = []; let cur = null;
  const push = (lon, lat, q) => cur.coords.push([r6(lon), r6(lat)]) && cur.t.push(r4(q.t)) && cur.width_mi.push(r4(q.wMi)) && cur.alpha.push(r4(q.a));
  const start = () => { cur = {coords:[], t:[], width_mi:[], alpha:[]}; parts.push(cur); };
  let prev = null;
  for(const p of pts){
    const q = {lat: p.lat, lon: C.toMapLon(p.lon), t: p.t, wMi: p.wMi, a: p.a};
    if(!prev){ start(); push(q.lon, q.lat, q); prev = q; continue; }
    if(Math.abs(q.lon - prev.lon) > 180){
      const edge = prev.lon > 0 ? 180 : -180, qLon = q.lon + (prev.lon > 0 ? 360 : -360);
      const f = (edge - prev.lon)/(qLon - prev.lon), mid = k => prev[k] + (q[k] - prev[k])*f;
      const m = {lat: mid('lat'), t: mid('t'), wMi: mid('wMi'), a: mid('a')};
      push(edge, m.lat, m); start(); push(-edge, m.lat, m);
    }
    push(q.lon, q.lat, q); prev = q;
  }
  return parts;
}

const features = [];
for(const m of C.MOONS){
  if(!m.present) continue;   // the viewer draws no line for a moon that is gone
  const L = C.leyTrack(m), parts = split(L.pts);
  const common = {moon: m.name, key: m.key, month: m.month, color: hex(m.color)};
  features.push({type:'Feature', id:`ley-${m.key}`,
    properties: {...common, kind:'ley_line', t_start: r4(m.tp - 2.5), t_end: r4(m.tp + 2.5), t_closest: m.tp,
      width_max_mi: r4(L.wMax), parts: parts.map(({t, width_mi, alpha}) => ({t, width_mi, alpha}))},
    geometry: {type:'MultiLineString', coordinates: parts.map(p => p.coords)}});
  features.push({type:'Feature', id:`ley-${m.key}-closest`,
    properties: {...common, kind:'ley_closest', t: m.tp, width_mi: r4(L.wMax)},
    geometry: {type:'Point', coordinates: [r6(C.toMapLon(L.per.lon)), r6(L.per.lat)]}});
}

const doc = {type:'FeatureCollection',
  metadata: {
    source: 'moons-of-ganthia tools/export_ley.js',
    crs: 'CRS84 degrees; longitude 0 is Rega\'s meridian (MapMaker georef_anchor)',
    dirole: [C.DIROLE_LON, C.DIROLE_LAT],
    planet_radius_km: C.R_PLANET,
    time: 'day of the 400-day year, 0 = midnight starting the 1st of Blackmoon at Dirole; the tracks repeat every year',
    ley_line: 'ground track under a moon from noon on the 18th to noon on the 23rd of its month; width follows the moon\'s apparent size'},
  features};
fs.mkdirSync(path.dirname(out), {recursive: true});
fs.writeFileSync(out, JSON.stringify(doc));
console.log(`wrote ${out}: ${features.length/2} ley lines, ${(fs.statSync(out).size/1024).toFixed(0)} KB`);
