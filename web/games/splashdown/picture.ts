// The island drawn as the game draws it, for the previews scripts/splashdown-picture.ts takes. Nothing in the game imports it.
import type { Fog, Mesh } from 'three';
import { bake } from '../paintball/bake.ts';
import { buildLevel, type Level } from '../paintball/level.ts';
import { byDay } from '../paintball/night.ts';
import { Field } from '../paintball/scene.ts';
import { groundAt, type World } from '../paintball/world.ts';
import { DAYS } from './skies/days.ts';
import { dress } from './skies/dress.ts';
import { Skyline } from './skies/sky.ts';
import { Deck } from './skies/deck.ts';
import level from './levels/island.json';

type Point = [x: number, y: number, z: number];
/** Where a camera is, standing on the ground if it has no height, what it looks at and how much it takes in, in degrees from top to bottom. */
export type View = { from: [x: number, y: number | null, z: number]; to: Point; fov?: number; /** Which of DAYS, if not a plain noon, and how far its weather has turned. */ day?: number; turned?: number; /** Which of LIGHTING. */ lighting?: Field['lighting'] };

let ready: Field | null = null, plain: World | null = null, on: number | undefined | null = null;
const spent: Record<string, number> = {};
let deck: Deck | null = null;
function field(day?: number) {
  if (!ready) {
    const canvas = document.body.appendChild(document.createElement('canvas'));
    canvas.style.cssText = 'display:block;width:100vw;height:100vh';
    ready = new Field(canvas); ready.lighting = 'Auto';
  }
  if (on === day) return ready;
  on = day; plain ??= buildLevel(level as unknown as Level);
  const t = performance.now(), w = day === undefined ? byDay(plain) : dress(plain, DAYS[day]), dressed = performance.now(), it = bake(w, true);
  let r = it.next();
  while (!r.done) r = it.next();
  Object.assign(spent, { dress: dressed - t, bake: performance.now() - dressed });
  ready.setWorld(w, r.value);
  return ready;
}
const frame = () => new Promise(r => requestAnimationFrame(r));
async function draw({ from: [x, y, z], to, fov = 50, day, turned = 0, lighting = 'Auto' }: View) {
  // From high up the clouds would only be in the way.
  const from: Point = [x, y ?? groundAt(field(day) && plain!, x, z) + 1.65, z], high = from[1] > 200, f = field(day), sky = day === undefined ? null : new Skyline(DAYS[day]).at(turned), cam = f.cam, dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2];
  f.lighting = lighting;
  for (const m of (f as unknown as { cloudMeshes: Mesh[] }).cloudMeshes) m.layers.set(high ? 1 : 0);
  cam.far = 2600; cam.fov = fov; cam.aspect = innerWidth / innerHeight; cam.rotation.order = 'YXZ';
  cam.position.set(...from);
  cam.rotation.set(Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(-dx, -dz), 0);
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  // The first sets the haze back to its range in play, which hides the far side of the island, and the undergrowth takes a while to come up.
  for (let i = 0; i < (high ? 2 : 40); i++) {
    const fog = f.stage.fog as Fog | null;
    if (sky) { (deck ??= new Deck(f.stage)).show(cam.position, Math.min(1, Math.max(0, (sky.weather.x - 0.1) / 0.14)), sky.shade, sky.cream, f.clock); f.skies(sky); } else if (fog) [fog.near, fog.far] = high ? [1200, 6000] : [700, 2300];
    f.updateFrustum(innerWidth, innerHeight);
    f.render(1 / 60, false, innerWidth, innerHeight);
    if (i % 20 < 2) await frame();
  }
}
Object.assign(globalThis, { drawView: draw, spent });
