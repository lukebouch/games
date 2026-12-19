// npm run daylight [old-town lakeside-camp]. Diffuse path tracing for the static daytime field.
// Direct sunlight stays in the shadow map. Bake only the sky, bounced light and stationary lamps.
import { writeFileSync } from 'node:fs';
import { bake, rgb, sunny } from '../games/paintball/bake.ts';
import { type Daylight, DENSITY, FIELDS, fieldParts, layout } from '../games/paintball/daylight.ts';
import { groundColour } from '../games/paintball/land.ts';
import { FILES } from '../games/paintball/maps/files.ts';
import { worldOf } from '../games/paintball/maps/index.ts';
import { byDay } from '../games/paintball/night.ts';
import { cast, groundAt, type World } from '../games/paintball/world.ts';

const samples = 96;
// Cosine-weighted disc lifted onto a hemisphere. Rotate the second bounce independently.
const rays = Array.from({ length: samples }, (_, i) => {
  const t = (i + 0.5) / samples, angle = 2.39996323 * i + 0.31;
  return [Math.sqrt(t) * Math.cos(angle), Math.sqrt(t) * Math.sin(angle), Math.sqrt(1 - t)];
});
const encode = (v: number) => Math.min(255, Math.round(Math.sqrt(v * 0.5) * 255));

function trace(w: World): Daylight {
  const it = bake(w, true);
  let r = it.next();
  while (!r.done) r = it.next();
  const { solid, near, mid } = fieldParts(w, r.value), parts = [...solid, ...near, ...mid];
  const sky = rgb(w.palette.hemiSky), sun = rgb(w.palette.sun);
  const colours = w.boxes.map(b => rgb(b.c)), soil = w.terrain.cap.map(c => groundColour(c, w.backdrop.ground));
  const [sx, sy, sz] = w.sun;

  function light(x: number, y: number, z: number, nx: number, ny: number, nz: number) {
    const sum = [0, 0, 0];
    for (let i = 0; i < samples; i++) {
      let px = x, py = y, pz = z, ax = nx, ay = ny, az = nz, red = 1, green = 1, blue = 1;
      for (let bounce = 0; bounce <= 2; bounce++) {
        const [a, b, c] = rays[(i * [1, 37, 59][bounce] + bounce * 13) % samples];
        // The two tangents are perpendicular to the face, including rotated trim.
        const side = Math.hypot(ax, az), u = side ? az / side : 1, v = side ? -ax / side : 0;
        const dx = ax * c + u * a + ay * v * b, dy = ay * c + side * b, dz = az * c + v * a - ay * u * b;
        const hit = cast(w, px, py, pz, dx, dy, dz, 32);
        if (!hit) {
          const k = dy > 0 ? 0.62 : 0.16;
          sum[0] += red * k * sky[0]; sum[1] += green * k * sky[1]; sum[2] += blue * k * sky[2];
          break;
        }
        ax = hit.nx; ay = hit.ny; az = hit.nz;
        const col = hit.box >= 0 ? colours[hit.box] : soil[Math.floor(hit.z + w.d / 2) * w.w + Math.floor(hit.x + w.w / 2)] ?? rgb(w.palette.ground);
        red *= col[0]; green *= col[1]; blue *= col[2];
        px = hit.x + ax * 0.006; py = hit.y + ay * 0.006; pz = hit.z + az * 0.006;
        const cosine = ax * sx + ay * sy + az * sz;
        if (cosine > 0 && sunny(w, px, py, pz)) {
          const k = 1.18 * cosine;
          sum[0] += red * k * sun[0]; sum[1] += green * k * sun[1]; sum[2] += blue * k * sun[2];
        }
      }
    }
    return sum.map(v => 0.035 + v / samples);
  }

  const surfaces = Buffer.alloc(parts.reduce((n, g) => n + g.getAttribute('position').count * 3, 0));
  let off = 0;
  for (const g of parts) {
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), col = g.getAttribute('color'), lamps = g.getAttribute('light');
    for (let i = 0; i < p.count; i++) {
      // Step just inside the face to avoid sampling the other side of a corner.
      const opposite = i ^ 2;
      const point = (axis: number) => {
        const a = p.getComponent(i, axis), d = p.getComponent(opposite, axis) - a;
        return a + Math.sign(d) * Math.min(0.045, Math.abs(d) * 0.2) + n.getComponent(i, axis) * 0.008;
      };
      const env = light(point(0), point(1), point(2), n.getX(i), n.getY(i), n.getZ(i));
      for (let k = 0; k < 3; k++) surfaces[off++] = encode(col.getComponent(i, k) * (env[k] + 2 * lamps.getComponent(i, k)));
    }
  }
  const ground = Buffer.alloc(w.w * w.d * DENSITY ** 2 * 4);
  off = 0;
  for (let j = 0; j < w.d * DENSITY; j++) for (let i = 0; i < w.w * DENSITY; i++) {
    const x = (i + 0.5) / DENSITY - w.w / 2, z = (j + 0.5) / DENSITY - w.d / 2;
    const env = light(x, groundAt(w, x, z) + 0.008, z, 0, 1, 0);
    for (const v of env) ground[off++] = encode(v);
    ground[off++] = 255;
  }
  return { layout: layout(parts), surfaces: surfaces.toString('base64'), ground: ground.toString('base64') };
}

const only = process.argv.slice(2);
for (const name of only.length ? only : FIELDS) {
  if (!FIELDS.includes(name)) throw new Error('Unknown Ultra map ' + name);
  console.time(name);
  const data = trace(byDay(worldOf(FILES.indexOf(name))));
  writeFileSync(new URL(`../games/paintball/maps/light/daylight-${name}.json`, import.meta.url), JSON.stringify(data) + '\n');
  console.timeEnd(name);
}
