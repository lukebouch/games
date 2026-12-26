// Whoever is on the train, a tick at a time: they walk about in a car as if it were the ground, and go where it goes.
import { fits, heightOf, step, trigger, unstick, type Body, type Weapon } from '../fight/guns.ts';
import { CROUCH, JUMP, tidy, type Control } from '../fight/messages.ts';
import { HALF, JUMP as LEAP, LOW } from '../fight/numbers.ts';
import type { World } from '../../../engine/world.ts';
import { SPRING } from '../gear.ts';
import type { Jumper } from '../jumper.ts';
import {
  BOARD,
  CARS,
  FLOOR,
  across,
  back,
  headOf,
  into,
  outOf,
  overField,
  type Frame,
  type Spot,
  type Train,
} from './cars.ts';
import type { Rails } from './rails.ts';

/** How far ahead of the train they duck for whatever is low over the roof, in seconds. */
const DUCK = 0.35;
const p: Spot = { x: 0, y: 0, z: 0 };
const q: Spot = { x: 0, y: 0, z: 0 };
const way = { vx: 0, vz: 0 };

/** From the middle of a car to where the next one has whoever walks on. */
export const reach = CARS.map((c, i) => ({
  fore: i ? c.half + (CARS[i - 1].ahead - CARS[i - 1].half - c.ahead - c.half) / 2 : 4.2 + HALF + 0.02,
  aft:
    i < CARS.length - 1 ? c.half + (c.ahead - c.half - CARS[i + 1].ahead - CARS[i + 1].half) / 2 : c.half + HALF + 0.02,
}));
/** Lets go of them, with the train's own speed. */
export function letGo(b: Jumper, f: Frame, t: number) {
  const { vx, vy, vz } = b.train!.on!.at;
  overField(f, vx, vz, b);
  b.vx += f.fx * f.v;
  b.vz += f.fz * f.v;
  b.vy = vy + f.up * f.v;
  b.ground = b.climb = false;
  b.train = { t };
}
/** One control of someone who is on it. Whether a ball left their gun. */
export function ride(w: World, rails: Rails, train: Train, b: Jumper, m: Weapon, k: Control): boolean {
  const { c, at: was } = b.train!.on!;
  const at: Body = { ...was, pace: b.pace };
  walk(w, rails.in[c], train.cars[c], at, b, k);
  const car = carUnder(at, c);
  const f = train.cars[car];
  if (car !== c) crossOver(at, train.cars[c], f);
  outOf(f, at.x, at.y, at.z, p);
  if (!fits(w, p.x, p.y, p.z, heightOf(at))) {
    stopShort(w, rails.in[car], f, was, at, car === c);
    outOf(f, at.x, at.y, at.z, p);
  }
  b.train = { t: train.tick, on: { c: car, at } };
  standAt(b, f, at);
  const ball = trigger(m, k, b);
  if (isOff(at, car)) {
    letGo(b, f, train.tick);
    if (!fits(w, b.x, b.y, b.z)) unstick(w, b);
  }
  return ball;
}
/** They duck by themselves for a tunnel, or whatever else is too low for them on the roof. */
function walk(w: World, inside: World, f: Frame, at: Body, b: Jumper, k: Control) {
  outOf(f, at.x, at.y, at.z, p);
  const far = f.v * DUCK;
  const low = !fits(w, p.x, p.y, p.z) || !fits(w, p.x + f.fx * far, p.y + f.up * far, p.z + f.fz * far);
  const stood = at.ground;
  step(inside, at, tidy({ ...k, b: low ? k.b | CROUCH : k.b, yaw: k.yaw - headOf(f) }));
  if (b.boots && stood && !at.ground && k.b & JUMP && at.vy > LEAP - 1) at.vy += SPRING;
}
function carUnder({ z }: Body, c: number) {
  if (z < -reach[c].fore && c > 0) return c - 1;
  return z > reach[c].aft && c < CARS.length - 1 ? c + 1 : c;
}
/** From one car into the next, which on a bend faces another way. */
function crossOver(at: Body, from: Frame, to: Frame) {
  overField(from, at.vx, at.vz, way);
  outOf(from, at.x, at.y, at.z, p);
  into(to, p.x, p.y, p.z, q);
  at.x = q.x;
  at.z = q.z;
  at.y = at.ground ? Math.max(q.y, at.y) : q.y;
  at.vx = across(to, way.vx, way.vz);
  at.vz = back(to, way.vx, way.vz);
}
/**
 * The island is in the way: they stop short of it in the car, or are pushed further in, or get swept off. `stayed` is
 * whether they are still in the same car.
 */
function stopShort(w: World, inside: World, f: Frame, was: Body, at: Body, stayed: boolean) {
  const tall = heightOf(at);
  const side = at.x > 0 ? 1 : -1;
  const level: Place = [at.x, was.y, at.z];
  const upright: Place = [was.x, at.y, was.z];
  const where: Place = [was.x, was.y, was.z];
  const ways: readonly Place[] = [
    level,
    upright,
    where,
    [side * Math.max(0, side * at.x - 0.3), at.y, at.z],
    [side * 0.9, Math.max(at.y, FLOOR + 0.01), at.z],
    [0, at.y, at.z],
  ];
  const isClear = ([x, y, z]: Place) => {
    outOf(f, x, y, z, p);
    return fits(w, p.x, p.y, p.z, LOW) && fits(inside, x, y, z, LOW);
  };
  const clear = stayed ? ways.find(isClear) : undefined;
  // Over a platform they only walk on, at the height they were, and whoever comes down on the island beside it stands
  // there. With something in front of them they still fall.
  const lands = at.vy < 0;
  if (clear === level) {
    at.vy = 0;
    at.ground ||= was.ground || lands;
  } else {
    at.vx = at.vz = 0;
    if (clear !== upright) {
      at.vy = 0;
      at.ground ||= clear === where && lands;
    }
  }
  if (!clear) return;
  [at.x, at.y, at.z] = clear;
  outOf(f, at.x, at.y, at.z, p);
  if (!fits(w, p.x, p.y, p.z, tall)) at.crouch = true;
}
type Place = readonly [x: number, y: number, z: number];
/** Has them on the field, at `p`, as they are in the car. */
function standAt(b: Jumper, f: Frame, at: Body) {
  b.x = p.x;
  b.y = p.y;
  b.z = p.z;
  overField(f, at.vx, at.vz, b);
  b.vy = at.vy;
  b.ground = at.ground;
  b.crouch = at.crouch;
  b.climb = at.climb;
  b.wade = false;
  if (at.jumping) b.jumping = true;
  else delete b.jumping;
}
const isOff = (at: Body, car: number) =>
  Math.abs(at.x) > BOARD + HALF + 0.02 ||
  (at.y < 0.2 && !at.ground) ||
  at.z < -reach[car].fore ||
  at.z > reach[car].aft ||
  at.y > 9;
