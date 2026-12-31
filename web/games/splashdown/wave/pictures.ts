// The great wave drawn as the game draws it, from anywhere and at any moment, for the pictures
// scripts/splashdown-wave.ts takes. Nothing in the game imports it.
import { bake } from '../../../engine/bake.ts';
import { buildLevel } from '../level.ts';
import { type Level } from '../../../engine/level.ts';
import { Field } from '../../../engine/scene.ts';
import { byDay } from '../../../engine/lamps.ts';
import type { View } from '../protocol.ts';
import type { Shown, Stage } from '../parts.ts';
import level from '../levels/island.json';
import { showWave } from './show.ts';

/**
 * Seconds since it set off, where the eye is, what it looks at and how much it takes in, in degrees from top to bottom.
 */
export type Shot = { at: number; from: [number, number, number]; to: [number, number, number]; fov?: number };
let field: Field;
let shown: Shown;
let tick = 0;
const wave = [1, 0, 8, 1];
const frame = () => new Promise(r => requestAnimationFrame(r));
async function open(from: number, size: number, lighting = 'Auto') {
  const canvas = document.body.appendChild(document.createElement('canvas'));
  canvas.style.cssText = 'display:block;width:100vw;height:100vh';
  const w = byDay(buildLevel(level as unknown as Level));
  const it = bake(w, true);
  let r = it.next();
  while (!r.done) r = it.next();
  field = new Field(canvas, { name: 'splashdown', watery: true, longSight: true });
  await field.loadWorld(w, r.value, false, false);
  field.lighting = lighting as typeof field.lighting;
  wave[2] = from;
  wave[3] = size;
  const nothing = () => {};
  shown = showWave({
    field,
    myId: 1,
    name: () => '',
    me: () => null,
    world: () => w,
    left: () => 300,
    tell: nothing,
    say: nothing,
    news: nothing,
    radio: () => null,
    hud: document.body,
    holding: () => 0,
    yaw: () => 0,
    signal: new AbortController().signal,
    laden: () => false,
    heave: () => 0,
    sound: nothing,
    splash: nothing,
    burst: nothing,
    view: () => ({ wave, tick, players: [] }) as unknown as View,
    colour: () => '#fff',
    veiled: () => false,
    now: () => tick / 60,
  } satisfies Stage);
  for (let i = 0; i < 3; i++) {
    draw();
    await frame();
  }
  if (lighting !== 'Low') await field.prepareDaylight();
}
function draw() {
  field.updateFrustum(innerWidth, innerHeight);
  shown.frame?.(1 / 60, tick, 0);
  field.things.begin();
  field.shades.begin();
  field.streaks.begin();
  field.ghosts.begin();
  shown.draw?.(tick / 60, [0, 0, 0, 1], () => undefined);
  field.render(1 / 60, false, innerWidth, innerHeight);
}
async function shoot({ at, from, to, fov = 74 }: Shot) {
  const cam = field.cam;
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const dz = to[2] - from[2];
  const until = Math.round(at * 60);
  cam.fov = fov;
  cam.aspect = innerWidth / innerHeight;
  cam.rotation.order = 'YXZ';
  cam.position.set(...from);
  cam.rotation.set(Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(-dx, -dz), 0);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  // On a tenth of a second at a time, and the last few seconds as they would go by.
  while (tick < until) {
    tick += until - tick > 240 ? 6 : 1;
    field.updateFrustum(innerWidth, innerHeight);
    if (until - tick < 240) draw();
    else shown.frame?.(0.1, tick, 0);
    if (tick % 60 < 6) await frame();
  }
  for (let i = 0; i < (field.lighting === 'Ultra' ? 60 : 3); i++) {
    draw();
    await frame();
  }
}
/** Milliseconds a frame takes here and now, over a good few, with the card made to finish each. */
async function cost(frames = 120) {
  const t = performance.now();
  for (let i = 0; i < frames; i++) {
    tick++;
    draw();
    await frame();
  }
  return { ms: (performance.now() - t) / frames, ...field.stats() };
}
Object.assign(globalThis, { wave: { open, shoot, cost } });
