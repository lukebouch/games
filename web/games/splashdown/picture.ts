// The island drawn as the game draws it, for the previews scripts/splashdown-picture.ts takes. Nothing in the game imports it.
import type { Fog, Mesh } from 'three';
import { bake } from '../paintball/bake.ts';
import { buildLevel, type Level } from '../paintball/level.ts';
import { byDay } from '../paintball/night.ts';
import { Field } from '../paintball/scene.ts';
import { cleared } from './visitors/grounds.ts';
import level from './levels/island.json';

type Point = [x: number, y: number, z: number];
/** Where a camera is, what it looks at and how much it takes in, in degrees from top to bottom. */
export type View = { from: Point; to: Point; fov?: number };

let ready: Field | null = null;
function field() {
  if (ready) return ready;
  const canvas = document.body.appendChild(document.createElement('canvas'));
  canvas.style.cssText = 'display:block;width:100vw;height:100vh';
  const w = byDay(buildLevel(cleared(level as unknown as Level))), f = new Field(canvas), it = bake(w, true);
  let r = it.next();
  while (!r.done) r = it.next();
  f.setWorld(w, r.value);
  f.lighting = 'Auto';
  return ready = f;
}
const frame = () => new Promise(r => requestAnimationFrame(r));
async function draw({ from, to, fov = 50 }: View) {
  // From high up the clouds would only be in the way.
  const high = from[1] > 200, f = field(), cam = f.cam, dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2];
  for (const m of (f as unknown as { cloudMeshes: Mesh[] }).cloudMeshes) m.layers.set(high ? 1 : 0);
  cam.far = 2600; cam.fov = fov; cam.aspect = innerWidth / innerHeight; cam.rotation.order = 'YXZ';
  cam.position.set(...from);
  cam.rotation.set(Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(-dx, -dz), 0);
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  // The first sets the haze back to its range in play, which hides the far side of the island, and the undergrowth takes a while to come up.
  for (let i = 0; i < (high ? 2 : 40); i++) {
    const fog = f.stage.fog as Fog | null;
    if (fog) [fog.near, fog.far] = high ? [1200, 6000] : [700, 2300];
    f.updateFrustum(innerWidth, innerHeight);
    f.render(1 / 60, false, innerWidth, innerHeight);
    if (i % 20 < 2) await frame();
  }
}
Object.assign(globalThis, { drawView: draw });
