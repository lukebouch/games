// A map drawn whole by day for its picture in the settings, from a page of its own that scripts/paintball-pictures.ts opens. Nothing in the game imports it.
import type { Fog } from 'three';
import { bake } from '../bake.ts';
import { byDay } from '../night.ts';
import { Field } from '../scene.ts';
import { indexWorld, type World } from '../world.ts';
import { worldOf } from './index.ts';

const FOV = 50;
/** Turned `yaw` from the south (as the game turns), `el` above level, and `near` times as far as keeps the whole map in sight. `cut` leaves out everything above that height, to see into a building. */
export type Eye = { yaw: number; el: number; near: number; cut?: number };
/** The map with nothing above `y`, and what reaches above it cut off there. */
const cutAt = (w: World, y: number): World => indexWorld({ ...w, boxes: w.boxes.filter(b => b.y0 < y).map(b => ({ ...b, y1: Math.min(b.y1, y) })), lamps: w.lamps.filter(l => l.y < y) });

const canvas = document.body.appendChild(document.createElement('canvas'));
canvas.style.cssText = 'display:block;width:100vw;height:100vh';
const field = new Field(canvas);

/** Draws map `id` as seen from `eye`. Done once it resolves. */
async function draw(id: number, eye: Eye) {
  const w = worldOf(id), day = eye.cut === undefined ? byDay(w) : cutAt(byDay(w), eye.cut), it = bake(day);
  let r = it.next();
  while (!r.done) r = it.next();
  field.setWorld(day, r.value);
  const fog = field.stage.fog as Fog | null;
  if (fog) [fog.near, fog.far] = w.backdrop.land ? [700, 2300] : [600, 1800];
  const W = innerWidth, H = innerHeight, t = Math.tan(FOV * Math.PI / 360), o = 0.85;
  // Far enough to see it all from the south at `o` above level, then turned and brought nearer.
  const dist = eye.near * (1.04 * Math.max(w.w / 2 / (t * W / H), (w.d / 2 * Math.sin(o) + 6 * Math.cos(o)) / t) + w.d / 4 * Math.cos(o));
  const cam = field.cam, c = Math.cos(eye.el);
  cam.far = 2400; cam.fov = FOV;
  cam.position.set(Math.sin(eye.yaw) * c * dist, Math.sin(eye.el) * dist, Math.cos(eye.yaw) * c * dist);
  cam.rotation.set(-eye.el, eye.yaw, 0);
  field.render(1 / 60, false, W, H);
  await new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f)));
  field.render(1 / 60, false, W, H);
}
Object.assign(globalThis, { drawMap: draw });
