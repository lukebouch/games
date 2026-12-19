// A metre-scale grid for night fog and specular highlights. All lamps share one texture,
// so a festival with hundreds of lanterns costs the same to shade as a single street light.
import { Data3DTexture, LinearFilter, Vector3 } from 'three';
import { sees, type World } from './world.ts';

const STEP = 1.25, RADIUS = 5;
export function lamplight(w: World) {
  const floor = Math.floor(Math.min(0, ...w.lamps.map(l => l.y)) - RADIUS);
  const high = Math.max(0, ...w.lamps.map(l => l.y)) + RADIUS;
  const width = Math.ceil(w.w / STEP), height = Math.ceil((high - floor) / STEP), depth = Math.ceil(w.d / STEP);
  const origin = new Vector3(-w.w / 2, floor, -w.d / 2);
  const data = new Uint8Array(width * height * depth * 4);
  // Alpha holds the energy. RGB is the sum of the incident directions weighted by energy.
  for (let i = 0; i < data.length; i += 4) data[i] = data[i + 1] = data[i + 2] = 128;
  for (const l of w.lamps) {
    const cx = Math.floor((l.x - origin.x) / STEP), cy = Math.floor((l.y - floor) / STEP), cz = Math.floor((l.z - origin.z) / STEP);
    const r = Math.ceil(RADIUS / STEP);
    for (let z = Math.max(0, cz - r); z <= Math.min(depth - 1, cz + r); z++)
      for (let y = Math.max(0, cy - r); y <= Math.min(height - 1, cy + r); y++)
        for (let x = Math.max(0, cx - r); x <= Math.min(width - 1, cx + r); x++) {
          const px = origin.x + STEP * (x + .5), py = floor + STEP * (y + .5), pz = origin.z + STEP * (z + .5);
          const dx = l.x - px, dy = l.y - py, dz = l.z - pz;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= RADIUS * RADIUS) continue;
          const energy = Math.round(52 * l.i * (1 - d2 / (RADIUS * RADIUS)) ** 2 / (1 + d2));
          if (energy < 2 || !sees(w, l.x, l.y, l.z, px, py, pz)) continue;
          const at = 4 * (x + width * (y + height * z));
          const amount = .5 * energy / Math.sqrt(.1 + d2);
          data[at] = Math.max(0, Math.min(255, Math.round(data[at] + amount * dx)));
          data[at + 1] = Math.max(0, Math.min(255, Math.round(data[at + 1] + amount * dy)));
          data[at + 2] = Math.max(0, Math.min(255, Math.round(data[at + 2] + amount * dz)));
          data[at + 3] = Math.min(255, data[at + 3] + energy);
        }
  }
  const light = new Data3DTexture(data, width, height, depth);
  light.minFilter = light.magFilter = LinearFilter;
  light.needsUpdate = true;
  return {
    lampGrid: { value: light }, lampOrigin: { value: origin },
    lampScale: { value: new Vector3(1 / (width * STEP), 1 / (height * STEP), 1 / (depth * STEP)) },
  };
}
export type Lamplight = ReturnType<typeof lamplight>;

export const LAMP_GRID = `
uniform highp sampler3D lampGrid;
uniform vec3 lampOrigin, lampScale;
vec4 lampsAt(vec3 p) {
  vec3 coord = (p - lampOrigin) * lampScale;
  if (any(greaterThan(abs(coord - .5), vec3(.5)))) return vec4(vec3(128./255.), 0.);
  return texture(lampGrid, coord);
}`;
