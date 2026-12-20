// Shade from the arena's large moving parts by day: wheels, coasters, sails. The sun's own shadow map is drawn once,
// so these get a smaller one of their own, drawn every frame from the same light.
import { DirectionalLight, type Object3D } from 'three/webgpu';
import { shadow } from 'three/tsl';
import type { Node } from 'three/webgpu';
import type { Ctx, Place } from './context.ts';
import { copy } from './light.ts';

/** Only the movers are on this layer while Ultra draws, so only they reach their shadow map, and only it. */
export const MOVERS = 5;

export function prepare(place: Place, ctx: Ctx) {
  if (place.night || !place.casters.length) return;
  const sun = new DirectionalLight();
  sun.castShadow = true;
  sun.shadow.camera.layers.set(MOVERS);
  const shade = shadow(sun) as unknown as Node<'float'>;
  place.movingShade = () => shade;
  const was = new Map<Object3D, [number, boolean]>();
  place.frame.push(() => {
    copy(ctx.lights.sun, sun);
    const size = Math.min(1024, Math.max(512, ctx.lights.sun.shadow.mapSize.x >> 2));
    if (sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); sun.shadow.map?.dispose(); sun.shadow.map = null; }
    sun.shadow.autoUpdate = true;
    for (const c of place.casters) { was.set(c, [c.layers.mask, c.castShadow]); c.layers.set(MOVERS); c.castShadow = true; }
  });
  place.after.push(() => {
    for (const [c, [mask, cast]] of was) { c.layers.mask = mask; c.castShadow = cast; }
    was.clear();
  });
  place.dispose.push(() => sun.dispose());
}
