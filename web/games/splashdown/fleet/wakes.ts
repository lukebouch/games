// What the fleet leaves behind it and throws up: foam behind a hull, dust behind wheels, and spray at the bow.
import type { Boxes } from '../../../kit/three/boxes.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { clamp } from '../../../kit/math.ts';
import type { World } from '../../../engine/world.ts';
import { SPEC, WHEELS, isBoat } from './craft.ts';
import { AGROUND, ALOFT, SKID } from './drive.ts';
import type { Ship } from './ships.ts';
import { loose } from './solid.ts';

/** How many spots of it are kept for each, a spot every so many seconds, each for so long. */
const SPOTS = 28;
const EVERY = 0.09;
const LASTS = 2.4;
/** The numbers of each spot: x, y, z, which way it went, when, and how much. */
const EACH = 6;
const DUST = '#d8c08a';

export type Wake = { spots: Float32Array; next: number; /** When the last was laid. */ laid: number };
export const newWake = (): Wake => ({ spots: new Float32Array(SPOTS * EACH).fill(-99), next: 0, laid: 0 });

function lay({ kind, x, z, yaw, wake }: Ship, time: number, much: number, y: number) {
  const { spots } = wake;
  const o = wake.next * EACH;
  const back = SPEC[kind].long * 0.8;
  spots[o] = x + Math.sin(yaw) * back;
  spots[o + 1] = y;
  spots[o + 2] = z + Math.cos(yaw) * back;
  spots[o + 3] = yaw;
  spots[o + 4] = time;
  spots[o + 5] = much;
  wake.next = (wake.next + 1) % SPOTS;
  wake.laid = time;
}
/** Leaves a spot behind one, if it goes fast enough on something that takes one. */
export function layWake(w: World, ship: Ship, time: number) {
  if (still() || time - ship.wake.laid < EVERY) return;
  const { kind, on, y } = ship;
  const fast = Math.abs(ship.raw);
  const skids = on & SKID;
  if (isBoat(kind) && !(on & (AGROUND | ALOFT)) && fast > 1.4) lay(ship, time, clamp(fast / 11, 0.15, 1), y);
  else if (kind === 'sub' && fast > 2 && y > -1.6) lay(ship, time, 0.4, y + 0.3);
  else if (kind in WHEELS && !(on & ALOFT) && (skids ? fast > 2 : fast > 6 && loose(w, ship.x, ship.z)))
    lay(ship, time, clamp(fast / 14, 0.3, 1) * (skids ? 1.2 : 0.8), y);
}

/** Draws what lies behind one. */
export function drawWake(foam: Boxes, w: World | null, { kind, wake }: Ship, time: number) {
  const { spots } = wake;
  const { wide } = SPEC[kind];
  const { rig } = foam;
  for (let i = 0; i < SPOTS; i++) {
    const o = i * EACH;
    const age = (time - spots[o + 4]) / LASTS;
    if (age > 1 || age < 0) continue;
    if (kind in WHEELS) drawDust(rig, w, spots, o, i, wide, age);
    else drawFoam(rig, spots, o, i, wide, age);
  }
}
function drawDust(rig: Rig, w: World | null, spots: Float32Array, o: number, i: number, wide: number, age: number) {
  const x = spots[o];
  const y = spots[o + 1];
  const z = spots[o + 2];
  const yaw = spots[o + 3];
  const colour = w?.terrain.cap[Math.floor(z + w.d / 2) * w.w + Math.floor(x + w.w / 2)] ?? DUST;
  const size = (0.25 + age * 0.9) * spots[o + 5] * (1 - age * age);
  for (const side of [-1, 1])
    rig
      .reset()
      .move(x + Math.cos(yaw) * side * wide * 0.8, y + 0.16 + age * 0.8, z - Math.sin(yaw) * side * wide * 0.8)
      .ry(i * 1.3 + age)
      .rx(i)
      .box(size, size, size, colour);
}
function drawFoam(rig: Rig, spots: Float32Array, o: number, i: number, wide: number, age: number) {
  const much = spots[o + 5];
  const half = wide * 0.75 + age * 2.6 * much;
  const size = (0.55 - age * 0.4) * (0.4 + much * 0.6);
  rig
    .reset()
    .move(spots[o], spots[o + 1] + 0.03 - age * 0.02, spots[o + 2])
    .ry(spots[o + 3]);
  // Two lines that spread from it, and what it churns up between them.
  for (const side of [-1, 1])
    rig
      .push()
      .move(side * half, 0, 0)
      .ry(-side * 0.28)
      .box(size, 0.05, 1.5 * much + 0.4, '#f4fdff')
      .pop();
  if (age >= 0.55) return;
  const colour = i & 1 ? '#e6fbff' : '#c9f3fb';
  rig.box(wide * 1.3 * (1 - age), 0.04, 1.2 * much + 0.4, colour, Math.sin(i * 2.1) * 0.12, 0, 0);
}

/** Water thrown out either side of the bow. */
export function drawSpray(foam: Boxes, ship: Ship, time: number) {
  const fast = clamp((Math.abs(ship.speed) - 5) / 12, 0, 1);
  const { wide, long } = SPEC[ship.kind];
  if (!fast || ship.on & (ALOFT | AGROUND) || ship.far > 1) return;
  const rig = foam.rig.reset().move(ship.x, ship.y, ship.z).ry(ship.yaw);
  const n = ship.far ? 5 : 11;
  for (let i = 0; i < n; i++) {
    for (const side of [-1, 1]) {
      const age = (time * 2.6 + i / n + (side > 0 ? 0.04 : 0)) % 1;
      const size = (0.2 - age * 0.11) * (0.6 + fast * 0.7);
      const high = 0.7 + ((i * 7) % 5) * 0.12;
      rig.box(
        size,
        size,
        size * 1.5,
        i & 1 ? '#ffffff' : '#c9f3fb',
        side * (wide * 0.86 + age * (0.9 + fast)),
        age * (1 - age) * (1.4 + fast * 2.2) * high,
        -long * 0.42 + age * (1.6 + fast * 2.4) + (i % 3) * 0.24,
      );
    }
  }
}
