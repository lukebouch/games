// The island with some of its places in one state or another, drawn as the game draws it, for
// scripts/splashdown-dress.ts. Nothing in the game imports it.
import type { Fog, Mesh } from 'three';
import { bake } from '../../../engine/bake.ts';
import { buildLevel } from '../level.ts';
import { type Level } from '../../../engine/level.ts';
import { Field } from '../../../engine/scene.ts';
import { groundAt, type World } from '../../../engine/world.ts';
import { find } from '../models.ts';
import type { Shown } from '../parts.ts';
import { DAYS } from '../skies/days.ts';
import { dress } from '../skies/dress.ts';
import { showSkies } from '../skies/show.ts';
import { cleared } from '../visitors/grounds.ts';
import level from '../levels/island.json';
import { named, statesOf } from './deal.ts';
import { SOFT } from './soft.ts';
import { withDress } from './world.ts';

export type View = {
  ids: string[];
  day: number;
  from: [x: number, y: number, z: number];
  to: [x: number, y: number, z: number];
  fov: number;
  /** What the clock says, and how long ago anything there was hit, in seconds. */
  t: number;
  since: number;
  /** Only what stands within that many metres of the first of them, which is much quicker. */
  near?: number;
};
let field: Field | null = null;
let plain: World | null = null;
let was = '';
let here: World | null = null;
let sky: Shown | null = null;
const told = { sky: [0, 0], phase: 'play', left: 0, tick: 0, flight: { x0: 0, z0: 0, x1: 1, z1: 0, y: 230 } };
const frame = () => new Promise(r => requestAnimationFrame(r));
function open({ ids, day, near }: View) {
  if (!field) {
    const canvas = document.body.appendChild(document.createElement('canvas'));
    canvas.style.cssText = 'display:block;width:100vw;height:100vh';
    field = new Field(canvas, { name: 'splashdown', watery: true });
  }
  const code = named(ids);
  const key = `${code} ${day} ${near}`;
  if (was === key) return field;
  was = key;
  plain ??= buildLevel(cleared(level as unknown as Level));
  let w = plain;
  const s = statesOf(code)[0];
  if (near && s)
    w = {
      ...w,
      boxes: w.boxes.map(b =>
        b.x1 > s.at[0] - near && b.x0 < s.at[0] + near && b.z1 > s.at[2] - near && b.z0 < s.at[2] + near
          ? b
          : { ...b, hide: true },
      ),
    };
  const t = performance.now();
  const more = withDress(w, code);
  const made = performance.now();
  here = dress(more, DAYS[day]);
  const it = bake(here, true);
  let r = it.next();
  while (!r.done) r = it.next();
  field.setWorld(here, r.value);
  const mine = more.boxes.slice(w.boxes.length);
  const solid = mine.filter(b => !b.deco).length;
  const moving = new Set(mine.map(b => b.axle)).size - 1;
  const took = `put on in ${Math.round(made - t)} ms, lit in ${Math.round(performance.now() - made)} ms`;
  document.title = `${ids}: ${mine.length} boxes, ${solid} solid, ${moving} moving; ${took}`;
  return field;
}
async function draw(v: View) {
  const f = open(v);
  const cam = f.cam;
  const states = statesOf(named(v.ids));
  const at = (p: View['from']): View['from'] => [p[0], p[1] < -90 ? groundAt(plain!, p[0], p[2]) + 1.65 : p[1], p[2]];
  const from = at(v.from);
  const to = at(v.to);
  const [dx, dy, dz] = to.map((n, i) => n - from[i]);
  f.lighting = 'High';
  for (const m of (f as unknown as { cloudMeshes: Mesh[] }).cloudMeshes) m.layers.set(0);
  cam.far = Math.max(cam.far, 2600);
  cam.fov = v.fov;
  cam.aspect = innerWidth / innerHeight;
  cam.rotation.order = 'YXZ';
  cam.position.set(...from);
  cam.rotation.set(Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(-dx, -dz), 0);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  for (let i = 0; i < 40; i++) {
    const fog = f.stage.fog as Fog | null;
    if (fog) [fog.near, fog.far] = [700, 2300];
    Object.assign(told, { sky: [v.day, 0], tick: Math.round(v.t * 60) });
    sky ??= showSkies({
      field: f,
      world: () => here,
      view: () => told,
      left: () => 0,
      tell() {},
      news() {},
      me: () => null,
    } as unknown as Parameters<typeof showSkies>[0]);
    sky.frame?.(1 / 60, told.tick, 0);
    f.updateFrustum(innerWidth, innerHeight);
    f.things.begin();
    f.streaks.begin();
    f.shades.begin();
    f.ghosts.begin();
    for (const s of states) {
      const l = new Float32Array(4);
      f.light(s.at[0], s.at[1] + 1.5, s.at[2], l);
      f.things.light = l as never;
      s.draw?.(
        f.things.rig.reset(),
        v.t + i / 60,
        () => v.since + i / 60,
        from,
        on => {
          f.things.light = (on ? [0.5, 0.5, 0.5, 1] : l) as never;
        },
      );
      for (const m of here!.marks ?? []) {
        if (m.kind === 'bounce' && m.is && m.is in SOFT) SOFT[m.is](f.things.rig.reset().move(m.x, m.y, m.z), 0);
      }
      for (const [x, y, z, kinds] of s.finds) find(f.things.rig.reset().move(x, y, z), kinds[0], 1);
    }
    f.render(1 / 60, false, innerWidth, innerHeight);
    if (i % 20 < 2) await frame();
  }
  return document.title;
}
Object.assign(globalThis, { drawDress: draw });
