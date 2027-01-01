// A bare page that draws one visitor on a level field as the game draws it, for scripts/splashdown-visitors.ts. Nothing
// in the game imports it.
import type { Fog } from 'three';
import { bake } from '../../../engine/bake.ts';
import { Kit } from '../../../engine/kit.ts';
import { byDay } from '../../../engine/lamps.ts';
import { Field } from '../../../engine/scene.ts';
import { find } from '../models.ts';
import { VISITORS } from './visitors.ts';

type Point = [x: number, y: number, z: number];
let field: Field | null = null;
let was = '';
const frame = () => new Promise(r => requestAnimationFrame(r));
function open(id: string) {
  const v = VISITORS.find(v => v.id === id)!;
  if (was === id && field) return v;
  const k = new Kit({ name: '', w: 96, d: 96 });
  k.zone(40, 0, 40, 1, 1);
  k.placed(0, 0, 0, 0, () => k.tint(-11, -11, 11, 11, '#86c353'));
  v.build(k);
  const w = byDay(k.done());
  // What the level is made of is in the page's title, to keep an eye on.
  const solid = w.boxes.filter(b => !b.deco).length;
  const moving = new Set(w.boxes.map(b => b.axle)).size - 1;
  document.title = `${id}: ${w.boxes.length} boxes, ${solid} solid, ${moving} moving`;
  field?.dispose();
  document.querySelector('canvas')?.remove();
  const canvas = document.body.appendChild(document.createElement('canvas'));
  canvas.style.cssText = 'display:block;width:100vw;height:100vh';
  field = new Field(canvas, { name: 'splashdown', watery: true, longSight: true });
  field.lighting = 'High';
  const it = bake(w, true);
  let r = it.next();
  while (!r.done) r = it.next();
  field.setWorld(w, r.value);
  was = id;
  return v;
}
async function draw(id: string, from: Point, to: Point, fov: number, t: number, rung: number) {
  const v = open(id);
  const f = field!;
  const cam = f.cam;
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const dz = to[2] - from[2];
  cam.fov = fov;
  cam.aspect = innerWidth / innerHeight;
  cam.rotation.order = 'YXZ';
  cam.position.set(...from);
  cam.rotation.set(Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(-dx, -dz), 0);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  for (let i = 0; i < 24; i++) {
    const fog = f.stage.fog as Fog | null;
    if (fog) [fog.near, fog.far] = [300, 1500];
    f.updateFrustum(innerWidth, innerHeight);
    f.things.begin();
    f.streaks.begin();
    f.shades.begin();
    f.ghosts.begin();
    f.things.light = [0.5, 0.5, 0.5, 1];
    const rig = f.things.rig;
    rig.reset();
    v.draw?.(rig, t + i / 60, () => rung + i / 60);
    for (const [x, y, z, kinds] of v.finds) find(rig.reset().move(x, y, z), kinds[0], 1);
    f.render(1 / 60, false, innerWidth, innerHeight);
    if (i > 20) await frame();
  }
  return document.title;
}
Object.assign(globalThis, { drawVisitor: draw });
