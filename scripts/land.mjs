/**
 * Build the map's land outline once, from Natural Earth 110m land (public domain).
 * Output: src/data/act3/land.ts, an equirectangular path in degrees.
 * Run: node scripts/land.mjs /tmp/land.geojson
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const src = JSON.parse(readFileSync(process.argv[2] ?? '/tmp/land.geojson', 'utf8'));

const perp = (p, a, b) => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  if (dx === 0 && dy === 0) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy);
  const cx = a[0] + Math.max(0, Math.min(1, t)) * dx;
  const cy = a[1] + Math.max(0, Math.min(1, t)) * dy;
  return Math.hypot(p[0] - cx, p[1] - cy);
};

function simplify(points, tol) {
  if (points.length < 3) return points;
  let max = 0;
  let idx = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const d = perp(points[i], points[0], points[points.length - 1]);
    if (d > max) {
      max = d;
      idx = i;
    }
  }
  if (max <= tol) return [points[0], points[points.length - 1]];
  return [...simplify(points.slice(0, idx + 1), tol).slice(0, -1), ...simplify(points.slice(idx), tol)];
}

const area = (ring) => {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    a += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  }
  return Math.abs(a / 2);
};

const round = (n) => Math.round(n * 10) / 10;
const parts = [];

for (const f of src.features) {
  const geom = f.geometry;
  const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
  for (const poly of polys) {
    for (const ring of poly) {
      if (area(ring) < 2.2) continue;
      const pts = simplify(ring, 0.55).map(([lon, lat]) => [round(lon), round(lat)]);
      if (pts.length < 4) continue;
      parts.push('M' + pts.map(([x, y]) => `${x} ${round(-y)}`).join('L') + 'Z');
    }
  }
}

const d = parts.join('');
const out = `/** Natural Earth 110m land, simplified. Public domain. Equirectangular, degrees. */
export const LAND_PATH =
  '${d}';
`;
writeFileSync('src/data/act3/land.ts', out);
console.log('rings', parts.length, 'chars', d.length, 'gz', Math.round((gzipSync(d).length / 1024) * 10) / 10, 'KB');
