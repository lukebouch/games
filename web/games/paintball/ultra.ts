// Optional daylight. The local materials stay usable while the file arrives.
import { BufferAttribute, DataTexture, LinearFilter, type Mesh, RGBAFormat } from 'three';
import { type Daylight, DENSITY, layout } from './daylight.ts';
import { defenseAt } from './maps/defense.ts';
import { FILES } from './maps/files.ts';
import { MAP_NAMES } from './rules.ts';
import { dayStaticMat, type GroundUniforms } from './shading.ts';
import type { World } from './world.ts';

const files = import.meta.glob<string>('./maps/light/*.json', { eager: true, import: 'default', query: '?url' });
export const daylightUrl = (w: World) => files[`./maps/light/daylight-${FILES[MAP_NAMES.indexOf(w.name)]}${defenseAt(w.name)?.point === w.zone ? '-defense' : ''}.json`];

function bytes(data: string) {
  const fromBase64 = (Uint8Array as unknown as { fromBase64?: (s: string) => Uint8Array }).fromBase64;
  if (fromBase64) return fromBase64(data);
  const binary = atob(data), out = new Uint8Array(binary.length);
  for (let i = 0; i < out.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

export async function loadDaylight(url: string, w: World, meshes: Mesh[], gt: GroundUniforms, signal: AbortSignal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Daylight: ${response.status}`);
  const data: Daylight = await response.json();
  signal.throwIfAborted();
  const parts = meshes.map(m => m.geometry), surfaces = bytes(data.surfaces), ground = bytes(data.ground);
  const width = w.w * DENSITY, height = w.d * DENSITY;
  if (layout(parts) !== data.layout || ground.length !== width * height * 4 ||
      surfaces.length !== parts.reduce((n, g) => n + g.getAttribute('position').count * 3, 0)) throw new Error('Stale daylight for ' + w.name);
  let at = 0;
  for (const g of parts) {
    const end = at + g.getAttribute('position').count * 3;
    g.setAttribute('radiance', new BufferAttribute(surfaces.subarray(at, end), 3, true));
    at = end;
  }
  const tex = new DataTexture(ground, width, height, RGBAFormat);
  tex.minFilter = tex.magFilter = LinearFilter;
  tex.needsUpdate = true;
  const opts = { bounce: true, shadows: true, field: true, traced: true };
  const solid = dayStaticMat(opts);
  const floor = dayStaticMat({ ...opts, ground: { ...gt, bounceMap: { value: tex } } });
  return { solid, floor, dispose() { solid.dispose(); floor.dispose(); tex.dispose(); } };
}
