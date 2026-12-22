// The draft island drawn as the game draws it, for land-picture.mjs. Nothing in the game imports it.
import type { Fog, Mesh } from 'three';
import { bake } from '../../games/paintball/bake.ts';
import { buildLevel, type Level } from '../../games/paintball/level.ts';
import { byDay } from '../../games/paintball/night.ts';
import { Field } from '../../games/paintball/scene.ts';

type View = { from: [number, number, number]; to: [number, number, number]; fov?: number; seconds?: number };
const frame = () => new Promise(r => requestAnimationFrame(r));
let field: Field;
async function open(level: Level) {
  const canvas = document.body.appendChild(document.createElement('canvas'));
  canvas.style.cssText = 'display:block;width:100vw;height:100vh';
  const w = byDay(buildLevel(level)), t = performance.now(), it = bake(w);
  let r = it.next();
  while (!r.done) r = it.next();
  field = new Field(canvas); field.setWorld(w, r.value); field.lighting = 'Auto';
  return Math.round(performance.now() - t);
}
async function draw({ from, to, fov = 50, seconds = 0 }: View) {
  const high = from[1] > 200, cam = field.cam, dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2];
  // From high up the clouds would only be in the way.
  for (const m of (field as unknown as { cloudMeshes: Mesh[] }).cloudMeshes) m.layers.set(high ? 1 : 0);
  cam.far = 2600; cam.fov = fov; cam.aspect = innerWidth / innerHeight; cam.rotation.order = 'YXZ';
  cam.position.set(...from); cam.rotation.set(Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(-dx, -dz), 0);
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  // On to a moment worth seeing, such as the geyser at its height.
  for (let i = 0; i < seconds * 60; i++) field.render(1 / 60, false, innerWidth, innerHeight);
  // Twice, as the first sets the haze back to its range in play.
  for (let i = 0; i < 2; i++) {
    const fog = field.stage.fog as Fog | null;
    if (fog) [fog.near, fog.far] = high ? [1200, 6000] : [700, 2300];
    field.updateFrustum(innerWidth, innerHeight); field.render(1 / 60, false, innerWidth, innerHeight);
    await frame(); await frame();
  }
}
Object.assign(globalThis, { openLand: open, drawView: draw });
