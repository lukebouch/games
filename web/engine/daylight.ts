// The offline bake and the game must walk exactly the same vertices, in patch order.
import type { BufferGeometry } from 'three';
import type { Scene } from './bake/model.ts';
import { seaLevel } from './bake/water.ts';
import type { DayBake } from './day-bake.ts';
import { patches } from './patches.ts';
import type { World } from './world.ts';

export const DENSITY = 2;
export function fieldParts(w: World, b: Scene, day?: DayBake) {
  const level = seaLevel(w);
  return {
    solid: patches(b, Math.max(36, Math.ceil(Math.max(w.w, w.d) / 7)), false, day, level),
    near: b.detailNear ? patches(b.detailNear, 36, false, day, level) : [],
    mid: b.detailMid ? patches(b.detailMid, 40, false, day, level) : [],
  };
}

/** Reject a stale layout instead of painting light onto the wrong faces. Round to millimetres across JS engines. */
export function layout(parts: BufferGeometry[]) {
  let hash = 0;
  for (const g of parts) {
    for (const p of g.getAttribute('position').array) hash = Math.imul(hash ^ Math.round(p * 1000), 16777619);
  }
  return hash >>> 0;
}
export type Daylight = { layout: number; surfaces: string; ground: string };
