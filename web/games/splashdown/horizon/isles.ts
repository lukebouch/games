// What stirs on the islands out there: a train on the viaduct, gulls, a lighthouse, and whoever lives on them.
import { STACK_LAMP } from '../../../engine/far/works.ts';
import { hash } from '../../../engine/kit.ts';
import type { Sight } from '../../../engine/surroundings.ts';
import { GLOW, SOFT, SOLID, WAGON, bird, castaway, duck, engine, snore, wagon } from './models.ts';
import { mod, type Of, type Vista } from './vista.ts';
import { CINDER, MAPS } from '../maps.ts';
import { drawVolcano } from './volcano.ts';

const { cos, floor, min, sin, PI } = Math;
/** Seconds from one train to the next, that each takes to go by, and how long it is in lengths of a wagon. */
const TRAINS = 58;
const PASSES = 44;
const LENGTH = 8;

type Stirs = { [K in Sight['kind']]?: (v: Vista, f: Of<K>) => void };
/** In the order they are drawn. */
const STIRS: Stirs = {
  volcano: drawVolcano,
  coast(v, f) {
    // The steam rising from Kettle Lake. All the movement on the horizon shares the same instanced mesh.
    if (f.x !== MAPS[CINDER].x || !v.sees(f.x - 14, v.sea + 85, f.z - 26, 64)) return;
    v.boxes.light = SOFT;
    for (let i = 0; i < 11; i++) {
      const a = (i + mod(v.t * 0.8, 1)) / 11;
      const size = (7 + a * 18) * min(1, (1 - a) * 3);
      v.on(f, 54 + a * 66)
        .move(-14 + a * a * 42, 0, -26 + 4 * sin(11 * a - v.t))
        .box(size, size * 0.76, size, '#e4e0db');
    }
  },
  viaduct: train,
  stack(v, f) {
    lamp(v, f);
    gulls(v, f, { y: f.h + 20, wide: 26, n: 9, size: 3 });
  },
  statue: (v, f) => gulls(v, f, { y: 150, wide: 46, n: 7, size: 3.4 }),
  karst: (v, f) => gulls(v, f, { y: f.h, wide: f.r, n: 9, size: 3.6 }),
  atoll(v, f) {
    if (!v.sees(f.x, v.sea + 8, f.z, 20)) return;
    v.on(f).move(-f.r * 0.12, 0, f.r * 0.1);
    duck(v.boxes, v.t);
  },
  castaway: camp,
  giant: sleeper,
};
const KINDS = Object.entries(STIRS) as [Sight['kind'], (v: Vista, f: Sight) => void][];
export function drawIsles(v: Vista, seen: readonly Sight[]) {
  for (const [kind, stirs] of KINDS) {
    for (const f of seen) {
      if (f.kind === kind) stirs(v, f);
    }
  }
}

/** Back and forth all day, in and out of the hill at either end. */
function train(v: Vista, f: Of<'viaduct'>) {
  if (!v.sees(f.x, v.sea + f.h, f.z, f.l)) return;
  const b = v.boxes;
  const far = f.l / 2 + 96;
  const run = far * 2 + LENGTH * WAGON;
  const way = floor(v.t / TRAINS) % 2 ? -1 : 1;
  const s = (mod(v.t, TRAINS) / PASSES) * run - far;
  for (let i = 0; i < LENGTH; i++) {
    const x = s - i * WAGON;
    if (x < -far || x > far) continue;
    v.on(f, f.h)
      .move(x * way, 0, 0)
      .ry((way * -PI) / 2);
    if (i) wagon(b, i);
    else engine(b);
  }
  b.light = SOFT;
  // Puffs are left where they were let out.
  for (let i = 0; i < 12; i++) {
    const a = (i + mod(v.t, 1)) * 0.75;
    const x = s + 5 - (a * run) / PASSES;
    if (x < -far || x > far) continue;
    const size = (3 + a * 1.5) * min(1, (9.5 - a) / 3);
    v.on(f, f.h + 15 + a * 2.6)
      .move(x * way, 0, 0)
      .box(size, size, size, '#f6f8fa');
  }
}

/** `n` gulls that go round and round something high, `wide` metres from it. */
function gulls(v: Vista, f: Sight, { y, wide, n, size }: { y: number; wide: number; n: number; size: number }) {
  if (!v.sees(f.x, v.sea + y, f.z, wide * 2)) return;
  const { boxes, t, sea } = v;
  boxes.light = SOLID;
  for (let i = 0; i < n; i++) {
    const a = t * (0.16 + 0.05 * hash(i, 1, 409)) + i * 2.4;
    const d = wide * (0.6 + 0.8 * hash(i, 2, 409));
    boxes.rig
      .reset()
      .move(f.x + sin(a) * d, sea + y + 12 * hash(i, 3, 409) + 3 * sin(t * 0.7 + i), f.z + cos(a) * d)
      .ry(a + PI / 2)
      .rz(-0.3);
    bird(boxes, size, sin(t * 6 + i * 2) * (sin(t * 0.6 + i) > 0 ? 1 : 0.25), '#fbfbf7');
  }
}

/** Two flashes, the second not so bright, every six seconds. */
function lamp(v: Vista, f: Of<'stack'>) {
  const y = f.h + STACK_LAMP;
  const a = mod(v.t, 6);
  let k = 0;
  if (a < 0.7) k = sin((a / 0.7) * PI);
  else if (a > 1.1 && a < 1.5) k = sin(((a - 1.1) / 0.4) * PI) * 0.7;
  if (!k || !v.sees(f.x, v.sea + y, f.z, 12)) return;
  v.boxes.light = GLOW;
  v.on(f, y)
    .box(7 * k, 5 * k, 7 * k, '#fff6cf')
    .box(30 * k, 1.3, 1.3, '#fff6cf')
    .box(1.3, 22 * k, 1.3, '#fff6cf');
}

function camp(v: Vista, f: Of<'castaway'>) {
  if (!v.sees(f.x, v.sea + 25, f.z, 45)) return;
  v.on(f, 2).move(2.5, 0.4, 3);
  castaway(v.boxes, v.t);
  // A fire to be seen by.
  v.boxes.light = SOFT;
  for (let i = 0; i < 9; i++) {
    const a = mod(v.t / 13 + i / 9, 1);
    const s = (0.8 + 4 * a) * min(1, (1 - a) * 3);
    v.on(f, 3 + a * 42)
      .move(-7 + a * a * 15, 0, 0)
      .ry(i)
      .box(s, s, s, i % 3 ? '#8f8a8c' : '#a8a3a5');
  }
}

/** It is fast asleep. */
function sleeper(v: Vista, f: Of<'giant'>) {
  if (!v.sees(f.x + f.l * 0.3, v.sea + f.h * 1.5, f.z, f.l * 0.4)) return;
  for (let i = 0; i < 3; i++) {
    const a = mod(v.t / 15 + i / 3, 1);
    v.on(f, f.h * (0.8 + a * 0.95))
      .move(f.l * (0.32 + a * 0.1), 0, 0)
      .rz(sin(a * 9 + i) * 0.16);
    snore(v.boxes, f.h * (0.16 + 0.26 * a) * min(1, a * 8, (1 - a) * 6));
  }
}
