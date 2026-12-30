// Turns an OpenStreetMap extract into the small street model the page ships with.
// Map data © OpenStreetMap contributors, ODbL. Usage: node tools/make-city.mjs osm.json route.json
import { readFileSync, writeFileSync } from 'node:fs';
const [osm, route] = process.argv.slice(2).map(f => JSON.parse(readFileSync(f)));
const LON = -0.1738373, LAT = 51.4951895, kx = 111320 * Math.cos(LAT * Math.PI / 180), kz = 111133;
const p = (lon, lat) => [Math.round((lon - LON) * kx * 10) / 10, Math.round(-(lat - LAT) * kz * 10) / 10];
const ring = g => { const o = []; for (const q of g) { const r = p(q.lon, q.lat), l = o.at(-1); if (!l || Math.hypot(l[0] - r[0], l[1] - r[1]) > .4) o.push(r); } if (o.length > 1 && Math.hypot(o[0][0] - o.at(-1)[0], o[0][1] - o.at(-1)[1]) < .5) o.pop(); return o; };
const area = r => { let a = 0; for (let i = 0; i < r.length; i++) { const [x, y] = r[i], [u, v] = r[(i + 1) % r.length]; a += x * v - u * y; } return a / 2; };
const height = t => { const h = parseFloat(t.height) || (parseFloat(t['building:levels']) || 0) * 3.3 + (t['building:levels'] ? 1.5 : 0); return Math.round((h || 12) * 10) / 10; };
const buildings = [], roads = [];
for (const e of osm.elements) {
  const t = e.tags ?? {};
  if (t.building) {
    const outers = e.type === 'way' ? [e.geometry] : e.members.filter(m => m.role === 'outer' && m.geometry).map(m => m.geometry);
    for (const g of outers) { const r = ring(g); if (r.length > 2 && Math.abs(area(r)) > 12) buildings.push([height(t), ...(area(r) < 0 ? r.reverse() : r).flat()]); }
  } else if (t.highway && e.geometry) {
    const w = { primary: 13, secondary: 11, tertiary: 9.5, unclassified: 8, residential: 7.5, living_street: 6, pedestrian: 8, service: 4 }[t.highway]; if (!w || t.tunnel) continue;
    roads.push([w, ...ring(e.geometry).flat()]);
  }
}
const walk = ring(route.routes[0].geometry.coordinates.map(([lon, lat]) => ({ lon, lat }))).flat();
writeFileSync(new URL('../src/data/southken.json', import.meta.url), JSON.stringify({ buildings, roads, walk }));
console.log(buildings.length, 'buildings', roads.length, 'roads', walk.length / 2, 'walk points', walk.join(' '));
