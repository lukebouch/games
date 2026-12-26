// The train in boxes, each car about the middle of its bed with the engine's way along -z, as cars.ts has them. What
// never moves on a car is drawn once and carried along with it, and what does is drawn every frame.
import type { Boxes } from '../../../kit/three/boxes.ts';
import { CARS, FLOOR, LOADS, ROOF, SEATS, SIDE, type Kind } from './cars.ts';
import { BIG, SMALL, engine } from './engine-model.ts';
import { LOAD } from './loads-model.ts';
import {
  BRASS,
  BRIGHT,
  CREAM,
  DARK_BRASS,
  DARK_PLANK,
  DARK_STEEL,
  DARK_WOOD,
  GLOW,
  INK,
  LIVERY,
  PANE,
  PLANK,
  SOOT,
  STEEL,
  WOOD,
  type Livery,
} from './paint.ts';
import { boards, both, bulkhead, lantern, post, railing, rungs, sign, steps, under, wheel, windowed } from './parts.ts';

const COAL = '#23252d';

function tender(b: Boxes, paint: Livery) {
  const r = b.rig;
  under(r, 1.9, INK, [-0.95, 0.95]);
  r.box(1.1, 0.06, 1.2, DARK_STEEL, 0, FLOOR - 0.03, -1.9).box(1.1, 0.06, 1.2, DARK_STEEL, 0, FLOOR - 0.03, 2);
  r.box(2 * SIDE, 0.12, 3.8, paint.dark, 0, FLOOR - 0.06, 0);
  r.box(2.46, 0.98, 3.06, paint.body, 0, 1.59, 0.2);
  for (const s of both) {
    r.box(0.02, 0.05, 2.7, paint.line, s * 1.24, 1.98, 0.2)
      .box(0.02, 0.05, 2.7, paint.line, s * 1.24, 1.2, 0.2)
      .box(0.02, 0.82, 0.05, paint.line, s * 1.24, 1.59, -1.13)
      .box(0.02, 0.82, 0.05, paint.line, s * 1.24, 1.59, 1.53);
    sign(r, 'SPLASHDOWN', s, [1.25, 1.74, 0.2], 0.056, paint.line);
    sign(r, 'ISLAND', s, [1.25, 1.38, 0.2], 0.062, paint.line);
  }
  r.box(2.4, 0.05, 3, COAL, 0, 2.065, 0.2);
  for (const e of both)
    r.box(0.1, 0.17, 3.16, BRASS, e * 1.23, 2.1, 0.2).box(2.36, 0.17, 0.1, BRASS, 0, 2.1, 0.2 + e * 1.53);
  // Heaped with coal, big lumps at the bottom, and the way in for the water behind it.
  for (let i = 0; i < 46; i++) {
    const x = (((i * 0.618) % 1) - 0.5) * 2;
    const z = (((i * 0.382 + 0.1) % 1) - 0.5) * 2;
    const k = 0.3 + ((i * 0.27) % 0.24);
    const up = 0.2 * (1 - x * x) * (1 - z * z);
    r.push()
      .move(x * 1.02, 2.1 + up, -0.05 + z * 1.12)
      .ry(i * 1.7)
      .rx(((i * 0.9) % 0.6) - 0.3)
      .box(k, 0.2, k * 0.9, i % 6 === 0 ? '#4a4f5e' : i % 2 ? COAL : '#333744')
      .pop();
  }
  for (const s of both) {
    rungs(r, { x: s * 0.95, z: -1.36 }, [1.25, 2], 'z', -1);
    rungs(r, { x: s * 0.95, z: 1.77 }, [1.25, 2], 'z', 1);
  }
  post(r, 0.24, 0.12, paint.body, [0, 2.08, 1.44]);
  r.box(0.34, 0.03, 0.07, STEEL, 0, 2.21, 1.44);
}

function coach(b: Boxes, paint: Livery) {
  const r = b.rig;
  const posts = [-3.23, -2.1, -0.95, 0.2, 1.35, 2.5, 3.23];
  under(r, 4.4, paint.coachDark, [-3, 3]);
  steps(r, 4.4, paint.coachDark);
  boards(r, -4.4, 4.4);
  windowed(r, { z0: -3.32, z1: 3.32, sill: FLOOR + 0.85, head: FLOOR + 1.7, posts: posts }, [
    paint.coach,
    paint.coachDark,
    paint.line,
  ]);
  for (const e of both) {
    bulkhead(r, e * 3.32, paint.coach, paint.line);
    railing(r, e * 4.36, e, INK);
  }
  for (const s of both) {
    sign(r, 'SPLASHDOWN ISLAND', s, [SIDE + 0.012, 3, 0], 0.05, paint.line);
    for (const e of both) {
      r.box(0.07, 2.05, 0.07, BRASS, s * (SIDE - 0.05), FLOOR + 1.02, e * 4.32);
      r.limb(s * (SIDE + 0.03), FLOOR + 0.2, e * 3.42, s * (SIDE + 0.03), FLOOR + 1.1, e * 3.42, 0.04, BRASS);
    }
  }
  // The roof, open at one corner of each end for the ladder, with a second one down the middle that lets light in.
  r.box(2 * SIDE + 0.24, 0.1, 6.72, paint.roof, 0, ROOF - 0.05, 0)
    .box(2 * SIDE + 0.3, 0.06, 6.72, paint.line, 0, ROOF - 0.09, 0)
    .box(1.2, 0.16, 6.8, paint.coachDark, 0, ROOF + 0.08, 0)
    .box(1.3, 0.05, 6.9, paint.roof, 0, ROOF + 0.185, 0);
  for (const s of both) {
    for (let i = 0; i < 9; i++) r.box(0.03, 0.1, 0.5, PANE, s * 0.605, ROOF + 0.09, (i - 4) * 0.72);
  }
  for (const e of both) {
    const w = SIDE + 0.57;
    const x = -e * (SIDE + 0.12 - w / 2);
    r.box(w, 0.1, 1.04, paint.roof, x, ROOF - 0.05, e * 3.88).box(w, 0.12, 0.06, paint.line, x, ROOF - 0.06, e * 4.4);
    rungs(r, { x: e * 0.9, z: e * 3.38 }, [FLOOR + 0.3, ROOF], 'z', e);
    post(r, 0.12, 0.26, SOOT, [-e * 0.2, ROOF + 0.2, e * 1.9]);
    post(r, 0.17, 0.05, SOOT, [-e * 0.2, ROOF + 0.44, e * 1.9]);
  }
  // Seats two by two, a luggage rack with somebody's hat box on it, and lamps.
  const plush = paint.coach === '#a83a34' ? '#3f7f63' : '#b5383a';
  for (const s of both) {
    for (const z of SEATS) {
      r.box(0.68, 0.14, 0.48, plush, s * 0.84, FLOOR + 0.36, z + 0.24)
        .box(0.62, 0.3, 0.4, DARK_WOOD, s * 0.84, FLOOR + 0.15, z + 0.24)
        .box(0.68, 0.6, 0.09, plush, s * 0.84, FLOOR + 0.68, z + 0.44)
        .box(0.72, 0.05, 0.12, BRASS, s * 0.84, FLOOR + 1, z + 0.44)
        .box(0.05, 0.22, 0.44, WOOD, s * 0.51, FLOOR + 0.52, z + 0.24);
    }
    r.box(0.34, 0.03, 6.2, DARK_BRASS, s * 1.0, FLOOR + 1.78, 0);
    for (let i = 0; i < 4; i++)
      r.box(
        0.3,
        0.2 + ((i * 3 + (s > 0 ? 1 : 0)) % 3) * 0.04,
        0.42 + (i % 2) * 0.14,
        ['#8c5a3a', '#3f6f86', '#c9a24a', '#a8416a'][(i + (s > 0 ? 1 : 0)) % 4],
        s * 1,
        FLOOR + 1.91,
        -2.6 + i * 1.6 + s * 0.3,
      );
  }
  r.box(2 * SIDE - 0.3, 0.03, 6.5, CREAM, 0, ROOF - 0.12, 0);
  for (const z of [-2.2, 0, 2.2]) lantern(b, [0, ROOF - 0.23, z], BRASS, 0.62);
  r.box(0.8, 0.012, 6.5, paint.coachDark, 0, FLOOR + 0.004, 0);
  for (const e of both) lantern(b, [e * 0.9, ROOF - 0.36, e * -3.5], BRASS, 0.9);
}
function wagon(b: Boxes, paint: Livery, load: string) {
  const r = b.rig;
  const c = paint.freight;
  under(r, 3.3, paint.freightDark, [-2.1, 2.1]);
  steps(r, 3.3, paint.freightDark);
  boards(r, -3.3, 3.3);
  for (const s of both) {
    for (let i = 0; i < 2; i++)
      r.box(0.1, 0.27, 4.5, i ? c : paint.freightDark, s * (SIDE - 0.05), FLOOR + 0.14 + i * 0.3, 0);
    r.box(0.14, 0.05, 4.5, paint.line, s * (SIDE - 0.05), FLOOR + 0.6, 0);
    for (let i = 0; i < 5; i++) r.box(0.1, 0.78, 0.12, INK, s * (SIDE + 0.03), FLOOR + 0.24, -2.1 + i * 1.05);
    sign(r, 'SIRR', s, [SIDE + 0.012, FLOOR + 0.3, 0.525], 0.05, CREAM);
    for (const e of both) {
      r.box(0.07, 0.95, 0.07, BRASS, s * (SIDE - 0.06), FLOOR + 0.47, e * 2.3);
      r.limb(s * (SIDE - 0.06), FLOOR + 0.9, e * 2.3, s * (SIDE - 0.06), FLOOR + 0.4, e * 3.2, 0.04, BRASS);
    }
  }
  LOAD[load]?.(r);
}
function freight(b: Boxes, paint: Livery, n: number) {
  const r = b.rig;
  const c = paint.freight;
  const c2 = paint.freightDark;
  const H = ROOF - 0.1;
  under(r, 3.3, c2, [-2.1, 2.1]);
  steps(r, 3.3, c2);
  boards(r, -3.3, 3.3);
  for (const s of both) {
    for (const e of both) {
      for (let i = 0; i < 6; i++) {
        const z = e * (0.85 + (i + 0.5) * 0.398);
        r.box(0.1, H - 0.8, 0.385, i % 2 ? c : c2, s * (SIDE - 0.05), (H + 0.8) / 2, z);
      }
    }
    r.box(0.1, H - FLOOR - 2.05, 1.7, c2, s * (SIDE - 0.05), (H + FLOOR + 2.05) / 2, 0)
      .box(0.09, 0.1, 5, INK, s * (SIDE + 0.03), FLOOR + 2.08, 0.75)
      .box(0.08, 0.08, 5, INK, s * (SIDE + 0.03), FLOOR - 0.02, 0.75);
    // The door stands back along its rail, with a lamp by it.
    r.box(0.08, 2, 1.66, paint.line, s * (SIDE + 0.08), FLOOR + 1.02, 1.72)
      .box(0.1, 0.12, 1.6, c2, s * (SIDE + 0.09), FLOOR + 0.12, 1.72)
      .box(0.1, 0.12, 1.6, c2, s * (SIDE + 0.09), FLOOR + 1.9, 1.72);
    r.push()
      .move(s * (SIDE + 0.09), FLOOR + 1.02, 1.72)
      .rx(s * 0.83)
      .box(0.1, 0.12, 2.3, c2)
      .pop();
    r.box(0.12, 0.3, 0.06, STEEL, s * (SIDE + 0.13), FLOOR + 1.1, 1);
    for (const z of [-0.86, 0.86]) r.box(0.13, 2.1, 0.1, INK, s * (SIDE - 0.05), FLOOR + 1.05, z);
    sign(r, 'SIRR', s, [SIDE + 0.012, 2.55, -1.72], 0.092, CREAM);
    sign(r, String(((n * 37) % 900) + 100), s, [SIDE + 0.012, 1.9, -1.72], 0.07, CREAM);
    for (const e of both) rungs(r, { x: s * SIDE, z: e * 2.75 }, [0.75, ROOF], 'x', s);
  }
  for (const e of both) {
    bulkhead(r, e * 3.24, c, paint.line);
    r.box(0.07, 0.07, 0.4, BRASS, e * 0.9, ROOF + 0.05, e * 3.2);
  }
  r.box(2 * SIDE + 0.06, 0.1, 6.72, paint.roof, 0, ROOF - 0.05, 0);
  for (let i = 0; i < 12; i++) r.box(2 * SIDE + 0.1, 0.02, 0.06, c2, 0, ROOF + 0.005, -3.08 + i * 0.56);
  for (let i = 0; i < 9; i++) r.box(0.6, 0.05, 0.7, i % 2 ? PLANK : DARK_PLANK, 0, ROOF + 0.035, -2.96 + i * 0.74);
  // Inside: posts, somebody's packing, and a lantern that swings from a hook.
  for (const s of both) {
    for (const z of [-2.2, -1.2, 1.2, 2.2])
      r.box(0.06, H - FLOOR, 0.1, DARK_WOOD, s * (SIDE - 0.13), (H + FLOOR) / 2, z);
    for (const y of [0.7, 1.4]) {
      for (const e of both) r.box(0.03, 0.12, 2.3, PLANK, s * (SIDE - 0.15), FLOOR + y, e * 2.02);
    }
  }
  lantern(b, [0, H - 0.17, 0.05], BRASS, 0.7);
  r.box(2.3, 0.02, 6.4, DARK_WOOD, 0, H - 0.01, 0);
}
function caboose(b: Boxes, paint: Livery, n: number) {
  const r = b.rig;
  const c = paint.caboose;
  const c2 = paint.cabooseDark;
  under(r, 3, c2, [-1.8, 1.8]);
  steps(r, 3, c2);
  boards(r, -3, 3);
  windowed(
    r,
    { z0: -2.94, z1: 1.92, sill: FLOOR + 0.9, head: FLOOR + 1.6, posts: [-2.85, -1.9, -1.1, 0.1, 0.9, 1.83] },
    [c, c2, paint.line],
  );
  bulkhead(r, -2.94, c, paint.line);
  bulkhead(r, 1.92, c, paint.line);
  railing(r, 2.96, 1, INK, true);
  for (const s of both) {
    r.box(0.05, 0.7, 0.62, c, s * (SIDE - 0.05), FLOOR + 1.25, -1.5);
    r.box(0.05, 0.7, 1, c, s * (SIDE - 0.05), FLOOR + 1.25, -0.5);
    sign(r, 'SIRR', s, [SIDE + 0.012, FLOOR + 1.26, -0.5], 0.06, CREAM);
    r.box(0.07, 2.05, 0.07, BRASS, s * (SIDE - 0.05), FLOOR + 1.02, 2.93);
  }
  r.box(2 * SIDE + 0.24, 0.1, 5.02, paint.roof, 0, ROOF - 0.05, -0.55);
  r.box(2 * SIDE + 0.3, 0.06, 5.02, paint.line, 0, ROOF - 0.09, -0.55);
  {
    const w = SIDE + 0.57;
    r.box(w, 0.1, 1.1, paint.roof, -(SIDE + 0.12 - w / 2), ROOF - 0.05, 2.51);
    r.box(w, 0.12, 0.06, paint.line, -(SIDE + 0.12 - w / 2), ROOF - 0.06, 3.05);
  }
  // The lookout on top, with windows all round.
  const mid = -0.5;
  r.box(1.56, 0.3, 1.7, c, 0, ROOF + 0.15, mid)
    .box(1.72, 0.09, 1.9, paint.roof, 0, ROOF + 0.82, mid)
    .box(1.6, 0.06, 1.74, paint.line, 0, ROOF + 0.31, mid)
    .box(1.5, 0.4, 1.64, '#6b8590', 0, ROOF + 0.55, mid);
  for (const s of both) {
    for (const e of both) r.box(0.1, 0.5, 0.1, c, s * 0.73, ROOF + 0.55, mid + e * 0.8);
  }
  for (const s of both) {
    r.box(0.09, 0.46, 0.09, c, s * 0.74, ROOF + 0.54, mid).box(0.09, 0.46, 0.09, c, 0, ROOF + 0.54, mid + s * 0.81);
  }
  for (const s of both) sign(r, String(n), s, [0.8, ROOF + 0.16, mid], 0.036, CREAM);
  rungs(r, { x: 0.9, z: 1.98 }, [FLOOR + 0.3, ROOF], 'z', 1);
  // Someone lives in here: a stove with its pipe, a bunk, a table and a pot of coffee.
  post(r, 0.24, 0.62, INK, [-0.92, FLOOR + 0.06, -2.45]);
  post(r, 0.27, 0.05, SOOT, [-0.92, FLOOR + 0.68, -2.45]);
  post(r, 0.07, 2.1, SOOT, [-0.92, FLOOR + 0.7, -2.45]);
  post(r, 0.16, 0.05, SOOT, [-0.92, ROOF + 0.55, -2.45]);
  r.box(0.16, 0.16, 0.16, '#3f86c9', -0.92, FLOOR + 0.8, -2.45);
  b.light = GLOW;
  r.box(0.16, 0.1, 0.03, '#ff9a3c', -0.92, FLOOR + 0.3, -2.2);
  b.light = [0, 0, 0, 1];
  r.box(0.56, 0.3, 1.8, DARK_WOOD, 0.9, FLOOR + 0.15, 0)
    .box(0.54, 0.14, 1.78, '#3f7f63', 0.9, FLOOR + 0.36, 0)
    .box(0.5, 0.12, 0.36, CREAM, 0.9, FLOOR + 0.48, -0.66)
    .box(0.55, 0.05, 0.7, '#e2483d', 0.9, FLOOR + 0.45, 0.45);
  lantern(b, [-0.4, ROOF - 0.34, -0.6]);
  // Red lamps at the very back, to be seen from behind.
  for (const s of both) {
    r.box(0.2, 0.28, 0.2, INK, s * 1.34, ROOF - 0.42, 2.02).box(0.1, 0.06, 0.1, BRASS, s * 1.34, ROOF - 0.25, 2.02);
    b.light = BRIGHT;
    r.box(0.12, 0.16, 0.05, '#ff4a36', s * 1.34, ROOF - 0.43, 2.13);
    r.box(0.05, 0.16, 0.12, '#6dff9a', s * 1.45, ROOF - 0.43, 2.02);
    b.light = [0, 0, 0, 1];
  }
}
/** The wheels of a car that isn't the engine. */
const BOGIES: Record<Kind, readonly number[]> = {
  engine: [],
  tender: [-0.95, 0.95],
  coach: [-3, 3],
  wagon: [-2.1, 2.1],
  freight: [-2.1, 2.1],
  caboose: [-1.8, 1.8],
};
export function wheels(b: Boxes, kind: Kind, spin: number, near: boolean) {
  const r = b.rig;
  for (const z of BOGIES[kind]) {
    for (const e of both) {
      for (const s of both) {
        r.push().move(s * 0.75, 0.31 + SMALL, z + e * 0.45);
        wheel(r, SMALL, (spin * BIG) / SMALL, INK, s, near, 3);
        r.pop();
      }
      if (near) r.box(1.4, 0.08, 0.08, DARK_STEEL, 0, 0.31 + SMALL, z + e * 0.45);
    }
  }
}

/** All of a car that never moves on it. */
export function car(b: Boxes, i: number, livery: number, load: number, n: number) {
  const paint = LIVERY[livery % LIVERY.length];
  const { kind } = CARS[i];
  b.rig.reset();
  b.light = [0, 0, 0, 1];
  if (kind === 'engine') engine(b, paint, n);
  else if (kind === 'tender') tender(b, paint);
  else if (kind === 'coach') coach(b, paint);
  else if (kind === 'wagon') wagon(b, paint, LOADS[load].is);
  else if (kind === 'freight') freight(b, paint, n);
  else caboose(b, paint, n);
}
