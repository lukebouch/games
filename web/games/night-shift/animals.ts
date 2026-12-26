// The guard and the raccoons, as the match keeps them.
import type { Vec } from './map.ts';
import type { Input, Light, MyThief } from './rules.ts';
import { Metered } from '../../kit/net/inbox.ts';

type Held = { a: boolean; b: boolean; c: boolean };
export type Control = { inbox: Metered<Input>; held: Held };

export type Thief = Vec &
  Control & {
    id: number;
    color: number;
    jailed: boolean;
    /** The plinth it is posing on, or -1, as what, and where it got up from. */
    plinth: number;
    pose: number;
    from: Vec;
    /** The case whose exhibit it has, or -1. */
    carry: number;
    /** How far it has carried the dinosaur with nobody at the tail. */
    strain: number;
    decoys: number;
    /** What it is holding on to do, to which case, and for how long. */
    goal: MyThief['goal'];
    workOn: number;
    work: number;
    // Seconds until it can pose or hop down again, can be grabbed, and can rattle the bars again.
    poseCool: number;
    safe: number;
    rattled: number;
    // For the report.
    stole: number;
    caught: number;
    freed: number;
    /** Seconds posing in the guard's light. */
    nerves: number;
  };

export type Guard = Light &
  Control & {
    id: number;
    color: number;
    // Seconds until it can grab again, the room lights go out, and they can be used again.
    cool: number;
    lightsLeft: number;
    lightsIn: number;
    /** Seconds the cameras still show every gallery, and how many more times they can. */
    camera: number;
    scans: number;
    /** Seconds they have been disconnected. */
    away: number;
    caught: number;
    fooled: number;
  };

const control = (): Control => ({ inbox: new Metered(), held: { a: false, b: false, c: false } });

/** Lets go of everything they hold. */
export function letGo(c: Control) {
  c.inbox.drop();
  c.held = { a: false, b: false, c: false };
}

export const newGuard = (id: number, color: number, post: Vec, scans: number): Guard => ({
  ...post,
  ...control(),
  id,
  color,
  aim: Math.PI / 2,
  stun: 0,
  lit: -1,
  cool: 0,
  lightsLeft: 0,
  lightsIn: 0,
  camera: 0,
  scans,
  away: 0,
  caught: 0,
  fooled: 0,
});

export const newThief = (id: number, color: number, decoys: number): Thief => ({
  x: 0,
  y: 0,
  ...control(),
  id,
  color,
  jailed: false,
  plinth: -1,
  pose: 0,
  from: { x: 0, y: 0 },
  carry: -1,
  strain: 0,
  decoys,
  goal: null,
  workOn: -1,
  work: 0,
  poseCool: 0,
  safe: 0,
  rattled: 0,
  stole: 0,
  caught: 0,
  freed: 0,
  nerves: 0,
});

export function stopWork(t: Thief) {
  t.work = 0;
  t.goal = null;
  t.workOn = -1;
}
