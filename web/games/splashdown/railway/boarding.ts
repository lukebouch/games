// Someone on foot who is where the train is: they step up into it, land on it, or are put out of its way.
import { fits } from '../fight/guns.ts';
import type { Control } from '../fight/messages.ts';
import { HALF, SOLO, STEP_UP, TALL } from '../fight/numbers.ts';
import { ladderAt, slide, type World } from '../../../engine/world.ts';
import type { Jumper } from '../jumper.ts';
import { CARS, SIDE, across, back, into, outOf, type Frame, type Spot, type Train } from './cars.ts';
import { reach } from './carried.ts';
import type { Rails } from './rails.ts';

/**
 * The fastest it may go by someone and still be got onto from beside it, in metres a second: with a run up, so that
 * whoever only stands there is brushed aside.
 */
const CATCH = 5.6;
/** What the cowcatcher does to whoever it catches: how hard it throws them to the side, and up. */
const TOSS = 5.6;
const HOP = 4.6;
/** How high a step up they try, highest first, as a doorway leaves no room for the most. */
const UPS = [STEP_UP, 0.28, 0.12];
const NONE = [0.02];
/** To the side they are nearer or to the other, and how far up, to be out of a car's way. */
const ASIDES = [
  { near: true, up: 0 },
  { near: true, up: 0.6 },
  { near: true, up: 1.12 },
  { near: false, up: 0 },
  { near: false, up: 1.12 },
];
/** Where they are in the car that is looked at, and somewhere they might be put. */
const p: Spot = { x: 0, y: 0, z: 0 };
const q: Spot = { x: 0, y: 0, z: 0 };
const sideOf = (x: number) => (x < 0 ? -1 : 1);

/** Whether it has them on it now. */
export function meet(w: World, rails: Rails, train: Train, b: Jumper, k: Control): boolean {
  const s = Math.sin(k.yaw);
  const e = Math.cos(k.yaw);
  const goX = e * k.side - s * k.fwd;
  const goZ = -s * k.side - e * k.fwd;
  for (let c = 0; c < CARS.length; c++) {
    const f = train.cars[c];
    into(f, b.x, b.y, b.z, p);
    const beyond = p.z < -reach[c].fore - 0.4 || p.z > reach[c].aft + 0.4;
    if (p.x > 2 || p.x < -2 || p.y < -1.9 || p.y > 5 || beyond) continue;
    const inside = rails.in[c];
    const hit = !fits(inside, p.x, p.y, p.z);
    const y = stepsTo(f, inside, b, hit, across(f, goX, goZ), back(f, goX, goZ));
    if (y !== null) {
      aboard(b, f, c, y, train.tick);
      return true;
    }
    if (!hit) continue;
    if (tossed(w, f, c, b, train.tick)) return false;
    aside(w, f, inside, b);
  }
  return false;
}
/** How high they stand in a car once they get on it, from going so far to its right and its back, or null. */
function stepsTo(f: Frame, inside: World, b: Jumper, hit: boolean, right: number, behind: number): number | null {
  const passing = b.train!.hit === undefined ? Math.abs(back(f, b.vx - f.fx * f.v, b.vz - f.fz * f.v)) : Infinity;
  // Whoever only stands there isn't scooped up as it goes by.
  const goesIn = right * sideOf(p.x) < -0.3;
  const walks = right * right + behind * behind > 0.1;
  const sure = passing < CATCH && (goesIn || !b.ground || (passing < 1 && walks));
  if (b.vy < 3.2 && (!hit || sure)) {
    const y = floorUnder(inside, hit, b.ground);
    if (y !== null) return y;
  }
  // Rungs, for whoever goes at them.
  if (hit || passing >= CATCH) return null;
  const rungs = ladderAt(inside, p.x, p.y, p.z, HALF);
  return rungs && -(right * rungs.nx + behind * rungs.nz) > 0.3 ? p.y : null;
}
/** Whatever is right under their feet, or no higher than a step up. */
function floorUnder(inside: World, hit: boolean, ground: boolean): number | null {
  for (const up of hit ? UPS : NONE) {
    if (!fits(inside, p.x, p.y + up, p.z)) continue;
    const down = up + (ground ? 0.02 : 0.14);
    const y = p.y + up;
    const fell = slide(inside, 1, -down, p.x - HALF, y, p.z - HALF, p.x + HALF, y + TALL, p.z + HALF);
    if (fell > -down + 1e-9) return y + fell;
  }
  return null;
}
/** Lands them in a car, or has them step up into it. */
function aboard(b: Jumper, f: Frame, c: number, y: number, t: number) {
  const vx = b.vx - f.fx * f.v;
  const vz = b.vz - f.fz * f.v;
  b.train = {
    t,
    on: {
      c,
      at: {
        x: p.x,
        y,
        z: p.z,
        vx: across(f, vx, vz),
        vy: 0,
        vz: back(f, vx, vz),
        crouch: b.crouch,
        ground: true,
        climb: false,
        wade: false,
        side: SOLO,
        ...(b.jumping ? { jumping: true as const } : {}),
      },
    },
  };
  delete b.glide;
  delete b.line;
  delete b.rail;
  delete b.swim;
}
/**
 * The cowcatcher puts them off to the side they are nearer, ahead of the wheels, or to the other if that one is walled
 * in. False if it isn't what has them, or there is no room for that.
 */
function tossed(w: World, f: Frame, c: number, b: Jumper, t: number) {
  const front = c === 0 && f.v > 0.6 && p.z < -2.9;
  const rear = c === CARS.length - 1 && f.v < -0.6 && p.z > 2.6;
  if ((!front && !rear) || Math.abs(p.x) >= SIDE + HALF) return false;
  const y = p.y + 0.1;
  const z = front ? -4.2 - HALF - 0.02 : 3 + HALF + 0.02;
  const v = f.v * 1.05;
  const isOpen = (side: number) => {
    outOf(f, side * 2.1, y + 0.4, z - v * 0.2, q);
    return fits(w, q.x, q.y, q.z);
  };
  const near = sideOf(p.x);
  const side = !isOpen(near) && isOpen(-near) ? -near : near;
  outOf(f, p.x, y, z, q);
  if (!fits(w, q.x, q.y, q.z)) return false;
  b.x = q.x;
  b.y = q.y;
  b.z = q.z;
  b.vx = f.fx * v - f.fz * side * TOSS;
  b.vz = f.fz * v + f.fx * side * TOSS;
  b.vy = HOP;
  b.ground = b.climb = false;
  b.train = { t, hit: t };
  return true;
}
/** Out of the way of a car that is where they are: beside it if there is room, or up on a platform. */
function aside(w: World, f: Frame, inside: World, b: Jumper) {
  for (const { near, up } of ASIDES) {
    const side = near ? sideOf(p.x) : -sideOf(p.x);
    for (let x = near ? Math.max(0.9, Math.abs(p.x)) : 1.6; x < 2.2; x += 0.06) {
      if (!fits(inside, side * x, p.y + up, p.z)) continue;
      outOf(f, side * x, p.y + up, p.z, q);
      if (!fits(w, q.x, q.y, q.z)) continue;
      b.x = q.x;
      b.y = q.y;
      b.z = q.z;
      // No longer walking into it, and never dragged along.
      const out = across(f, b.vx, b.vz) * side;
      const add = Math.max(0, 1.2 - out) * side;
      b.vx -= f.fz * add;
      b.vz += f.fx * add;
      return;
    }
  }
}
/** Someone who comes down under a canopy onto the train lands on it. */
export function landOn(rails: Rails, train: Train, b: Jumper) {
  for (let c = 0; c < CARS.length; c++) {
    const f = train.cars[c];
    const inside = rails.in[c];
    const long = CARS[c].half + HALF;
    into(f, b.x, b.y, b.z, p);
    if (Math.abs(p.x) > SIDE + HALF || p.y < 0 || p.y > 5 || Math.abs(p.z) > long) continue;
    if (fits(inside, p.x, p.y, p.z)) continue;
    for (let up = 0.1; up < 0.75; up += 0.1) {
      if (!fits(inside, p.x, p.y + up, p.z)) continue;
      aboard(b, f, c, p.y + up, train.tick);
      b.ground = true;
      return;
    }
  }
}
