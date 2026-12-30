// The island drawn as the game draws it, for the previews scripts/splashdown-picture.ts takes. Nothing in the game
// imports it.
import type { Fog, Mesh } from 'three';
import { byDay } from '../../engine/lamps.ts';
import { bake } from '../../engine/bake.ts';
import { buildLevel } from './assemble.ts';
import { ISLAND } from './maps.ts';
import { Field } from '../../engine/scene.ts';
import { groundAt, type World } from '../../engine/world.ts';
import { DAYS } from './skies/days.ts';
import { dress } from './skies/dress.ts';
import { showSkies } from './skies/show.ts';
import { island } from './island-file.ts';
import type { Shown } from './parts.ts';

type Point = [x: number, y: number, z: number];
/**
 * Where a camera is, standing on the ground if it has no height, what it looks at and how much it takes in, in degrees
 * from top to bottom.
 */
export type View = {
  map?: number;
  from: [x: number, y: number | null, z: number];
  to: Point;
  fov?: number;
  /** Which of DAYS, if not a plain noon, whether its weather has turned, and the tick, which lightning goes by. */ day?: number;
  turned?: boolean;
  tick?: number;
  /** Which of LIGHTING. */ lighting?: Field['lighting'];
};

let ready: Field | null = null;
let which: number;
let plain: World;
let on: number | undefined | null = null;
const spent: Record<string, number> = {};
/** What the live sky is told in place of a match. */
const told = { sky: [0, 0], phase: 'play', left: 0, tick: 0, flight: { x0: 0, z0: 0, x1: 1, z1: 0, y: 230 } };
let live: Shown | null = null;
let dressed: World | null = null;
function field(day?: number) {
  if (!ready) {
    const canvas = document.body.appendChild(document.createElement('canvas'));
    canvas.style.cssText = 'display:block;width:100vw;height:100vh';
    ready = new Field(canvas, { name: 'splashdown', watery: true });
    ready.lighting = 'Auto';
  }
  if (on === day) return ready;
  on = day;
  const t = performance.now();
  const w = (dressed = day === undefined ? byDay(plain) : dress(plain, DAYS[day]));
  const begun = performance.now();
  const it = bake(w, true);
  let r = it.next();
  while (!r.done) r = it.next();
  Object.assign(spent, { dress: begun - t, bake: performance.now() - begun });
  ready.setWorld(w, r.value);
  return ready;
}
const frame = () => new Promise(r => requestAnimationFrame(r));
async function draw({ map = ISLAND, from: [x, y, z], to, fov = 50, day, turned, tick = 0, lighting = 'Auto' }: View) {
  if (which !== map) {
    plain = buildLevel(await island(map));
    which = map;
    on = null;
    live = null;
  }
  // From high up the clouds would only be in the way of a plain noon.
  const from: Point = [x, y ?? groundAt(plain, x, z) + 1.65, z];
  const high = from[1] > 200;
  const f = field(day);
  const cam = f.cam;
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const dz = to[2] - from[2];
  f.lighting = lighting;
  for (const m of (f as unknown as { cloudMeshes?: Mesh[] }).cloudMeshes ?? [])
    m.layers.set(high && day === undefined ? 1 : 0);
  // As far as the game itself sees, or the sky, which stands beyond the far islands, would be cut off.
  cam.far = Math.max(cam.far, 2600);
  cam.fov = fov;
  cam.aspect = innerWidth / innerHeight;
  cam.rotation.order = 'YXZ';
  cam.position.set(...from);
  cam.rotation.set(Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(-dx, -dz), 0);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  // The first sets the haze back to its range in play, which hides the far side of the island, and the undergrowth
  // takes a while to come up.
  for (let i = 0; i < (high ? 2 : 40); i++) {
    const fog = f.stage.fog as Fog | null;
    if (day !== undefined) {
      Object.assign(told, { sky: [day, turned ? 1e6 : 0], tick });
      live ??= showSkies({
        field: f,
        world: () => dressed,
        view: () => told,
        left: () => 0,
        tell() {},
        news() {},
        me: () => null,
      } as unknown as Parameters<typeof showSkies>[0]);
      live.frame?.(1 / 60, tick, 0);
    } else if (fog) [fog.near, fog.far] = high ? [1200, 6000] : [700, 2300];
    f.updateFrustum(innerWidth, innerHeight);
    f.render(1 / 60, false, innerWidth, innerHeight);
    if (i % 20 < 2) await frame();
  }
}
Object.assign(globalThis, { drawView: draw, spent, shown: () => ({ f: ready, w: dressed }) });
