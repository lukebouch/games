// The draft island drawn as the game draws it, for land-picture.mjs. Nothing in the game imports it.
import type { Fog, Mesh } from 'three';
import { bake } from '../../engine/bake.ts';
import { buildLevel } from '../../games/splashdown/level.ts';
import { type Level } from '../../engine/level.ts';
import { byDay } from '../../engine/lamps.ts';
import { Field } from '../../engine/scene.ts';

type View = { from: [number, number, number]; to: [number, number, number]; fov?: number; seconds?: number };
const frame = () => new Promise(r => requestAnimationFrame(r));
let field: Field;
async function open(level: Level, lighting = 'Auto', night = false) {
  const canvas = document.body.appendChild(document.createElement('canvas'));
  canvas.style.cssText = 'display:block;width:100vw;height:100vh';
  const lit = buildLevel(level);
  const w = night ? lit : byDay(lit);
  const t = performance.now();
  const it = bake(w, true);
  let r = it.next();
  while (!r.done) r = it.next();
  field = new Field(canvas, { name: 'splashdown' });
  await field.loadWorld(w, r.value, night, false);
  field.lighting = lighting as typeof field.lighting;
  for (let i = 0; i < 3; i++) {
    field.updateFrustum(innerWidth, innerHeight);
    field.render(1 / 60, false, innerWidth, innerHeight);
    await frame();
  }
  if (lighting !== 'Low') await field.prepareDaylight();
  return Math.round(performance.now() - t);
}
async function draw({ from, to, fov = 50, seconds = 0 }: View) {
  const high = from[1] > 200;
  const cam = field.cam;
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const dz = to[2] - from[2];
  // From high up the clouds would only be in the way.
  for (const m of (field as unknown as { cloudMeshes: Mesh[] }).cloudMeshes) m.layers.set(high ? 1 : 0);
  cam.far = 2600;
  cam.fov = fov;
  cam.aspect = innerWidth / innerHeight;
  cam.rotation.order = 'YXZ';
  cam.position.set(...from);
  cam.rotation.set(Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(-dx, -dz), 0);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  // On to a moment worth seeing, such as the geyser at its height.
  for (let i = 0; i < seconds * 60; i++) field.render(1 / 60, false, innerWidth, innerHeight);
  // The first sets the haze back to its range in play, and the undergrowth takes a while to come up.
  for (let i = 0; i < (field.lighting === 'Ultra' ? 90 : high ? 2 : 40); i++) {
    const fog = field.stage.fog as Fog | null;
    if (fog) [fog.near, fog.far] = high ? [1200, 6000] : [700, 2300];
    field.updateFrustum(innerWidth, innerHeight);
    field.render(1 / 60, false, innerWidth, innerHeight);
    // Ultra draws nothing until it has had real frames to get ready in.
    if (i % 20 < 2 || field.lighting === 'Ultra') await frame();
  }
}
Object.assign(globalThis, { openLand: open, drawView: draw });
