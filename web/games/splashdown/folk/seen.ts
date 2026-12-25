// The island's people as a browser has them: where each has got to, what it was last told of them, and how they stand.
import type { World } from '../../../engine/world.ts';
import { groundAt, waterAt } from '../../../engine/world.ts';
import { GONE, NAP, RISE, SULK, Trail, newAt, where, type Act, type At } from './act.ts';
import { Canvas } from './canvas.ts';
import { JOINTS, newPose, type Joints, type Look, type Pose } from './doll.ts';
import { FAVOURS, type Favour } from './favours.ts';
import { CASTS } from './ground.ts';
import type { Place } from './homes.ts';
import { LOOKS } from './looks.ts';
import { FOLK, NELL, OTTOLINE, type Person } from './people.ts';
import type { Setting } from './props/setting.ts';
import { EXITS, NONE, WHO, type Told } from './told.ts';
import type { Ware } from './words.ts';

/** Before anything that has happened, in seconds. */
const LONG_AGO = -99;

/** One of those together, as drawn. */
export type Body = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  look: Look;
  pose: Pose;
  /** Where their joints are going, and their head if it is turned to somebody. */
  goal: Joints;
  /** They were drawn in the last frame. */
  seen: boolean;
  /** How far their head is turned to somebody, 0 to 1, and how far up or down that is. */
  turned: number;
  nod: number;
};
export type One = {
  who: number;
  person: Person;
  bodies: Body[];
  work: Place;
  crate: Place;
  bed: Place;
  out: Place;
  /** What they leave in. */
  how: (typeof EXITS)[number];
  act: Act;
  was: Act;
  at: At;
  crew: At[];
  trail: Trail;
  coat: readonly number[];
  ware: Ware;
  /** The tick they last spoke at, what they said, when, and for how long it stays up. */
  tick: number;
  words: string;
  spoke: number;
  stays: number;
  /** When paint last hit them. */
  hurt: number;
  light: Float32Array;
  lit: number;
  /** There is nothing over them to keep the rain off. */
  bare: boolean;
  setting: Setting;
  canvas: Canvas | null;
  /** She has something on that canvas. */
  painted: boolean;
  /** How high the water is where her float lies. */
  float: number;
};

/** That far ahead of a place, the way it faces. */
export const ahead = (p: Place, d: number) => ({ x: p.x - Math.sin(p.yaw) * d, z: p.z - Math.cos(p.yaw) * d });

/** What each pose is drawn with, whoever's it is. */
type Brush = Pick<Pose, 'paint' | 'glow'>;
const newBody = (look: Look, n: number, brush: Brush): Body => ({
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  look,
  pose: Object.assign(newPose(), { n, ...brush }),
  goal: new Float32Array(JOINTS),
  seen: false,
  turned: 0,
  nod: 0,
});
/** The `i`th of those the server tells of, as they are at `tick`. */
export function newOne(told: NonNullable<Told['folk']>, i: number, tick: number, w: World | null, brush: Brush): One {
  const { who: all, acts, says } = told;
  const n = i * WHO;
  const who = all[n];
  const person = FOLK[who];
  const place = (at: number): Place => ({
    x: all[at] / 10,
    y: all[at + 1] / 10,
    z: all[at + 2] / 10,
    yaw: all[at + 3] / 100,
  });
  const work = place(n + 1);
  const act = acts[i];
  const at = where(w, person.pace, act, tick, newAt());
  const trail = new Trail(6);
  trail.from(at, at.yaw, act);
  return {
    who,
    person,
    bodies: LOOKS[who].map((look, j) => newBody(look, j, brush)),
    work,
    crate: place(n + 5),
    bed: place(n + 9),
    how: EXITS[all[n + 13]],
    out: place(n + 14),
    act,
    was: act,
    at,
    crew: [],
    trail,
    coat: [],
    ware: { favour: NONE, kind: -1, x: 0, y: 0, z: 0, on: -1, has: 0 },
    tick: says[i * 2 + 1],
    words: '',
    spoke: LONG_AGO,
    stays: 0,
    hurt: LONG_AGO,
    light: new Float32Array([0.5, 0.5, 0.5, 1]),
    lit: LONG_AGO,
    bare: true,
    setting: { far: 0, t: 0, turn: 0, busy: false, dark: false, less: '', glow: brush.glow },
    canvas: who === OTTOLINE ? new Canvas() : null,
    painted: false,
    float: w && who === NELL ? floatsAt(w, work) : work.y,
  };
}
function floatsAt(w: World, work: Place): number {
  const { x, z } = ahead(work, CASTS);
  return waterAt(w, x, groundAt(w, x, z) + 0.02, z) ?? work.y - 0.3;
}

/** What they would like done, or null if it is nothing, or a swap. */
export const favourOf = ({ ware }: One): Favour | null => (ware.favour >= 0 ? FAVOURS[ware.favour] : null);
export const isSulking = (o: One) => o.act[0] === SULK;
export const isAsleep = (o: One) => o.act[0] === NAP && o.at.rest >= 0;
/** They have left, and taken their balloon if they had one. */
export const hasFlown = (o: One) => o.act[0] === RISE || o.act[0] === GONE;
