// Holds everything still for its picture: each by the same models the match draws, doing what it does there.
import type { Rig } from '../../../kit/three/rig.ts';
import { TICK } from '../../../shared/protocol.ts';
import { bird } from '../../paintball/roost.ts';
import { catchOf } from '../parklife/fish.ts';
import { catching } from '../parklife/fishes.ts';
import { partsOf, type FishKind } from '../sea/life-fish.ts';
import { newDrawn, pose, settle } from '../wildlife/drawn.ts';
import { giant, type Big } from '../wildlife/giants.ts';
import { KINDS, PLAIN, type Kind, type Name } from '../wildlife/kinds.ts';
import { LEGENDS } from '../wildlife/legends.ts';
import { animal } from '../wildlife/models.ts';
import { CALM, FLY, GO, LOOK, SOAR, SWARM, newAt, paceOf, where } from '../wildlife/way.ts';
import { bare, wear, type Coat } from './coats.ts';

type Draw = (r: Rig) => void;
/** What it does and for how many seconds it has been at it. `n` is its number, which settles its colours, and `on` has it on the move. */
export type Doing = { act?: number; at?: number; n?: number; look?: number; on?: boolean; wet?: number; load?: boolean; coat?: Coat; down?: number; x?: number; z?: number; yaw?: number; k?: number; up?: number };
const spot = newAt(), NONE: readonly number[] = [], AIRBORNE = [SOAR, FLY, SWARM];
/** One of the island's animals. */
export const beast = (name: Name, d: Doing = {}): Draw => r => {
  const k = KINDS.find(q => q.name === name) as Kind, act = d.act ?? CALM, n = d.n ?? 1, at = d.at ?? 2.2, it = newDrawn(), air = AIRBORNE.includes(act);
  const way = act === SOAR ? [SOAR, 0, 0, 0, 0, 0, 0, 0, 200] : air ? [FLY, 0, 0, 0, 0, 0, 0, 0, 900, 90, 60, 0] : d.on ? [act, 0, 0, 0, 0, -4000] : [act, 0, 0, 0, 0, 0];
  for (let s = Math.max(0, at - 1.5); s <= at + 0.001; s += 1 / 30) { where(null, k.needs, k.pace, way, n, s / TICK, spot); spot.y = 0; settle(it, null, k, spot, way, n, d.look ?? PLAIN, 40 + s, 1 / 30); }
  pose.far = 0; pose.wet = d.wet ?? 0; pose.load = d.load ? 'goldRifle' : null; pose.coat = NONE; if (air) { pose.climb = 0; pose.lean = 0.12; }
  if (d.down !== undefined) pose.down = d.down; if (d.up !== undefined) pose.alert = d.up;
  r.push().move(d.x ?? 0, -(d.wet ?? 0) * (d.look === 2 ? 0.56 : 1), d.z ?? 0).ry(d.yaw ?? 0).scale(d.k ?? 1);
  if (d.coat) wear(r, d.coat); animal(r, name, pose); if (d.coat) bare(r); r.pop();
};
/** Several things in the one picture. */
export const all = (...these: Draw[]): Draw => r => { for (const f of these) f(r); };

/** One of the legends, by its number. */
export const fable = (kind: number, act = CALM, at = 2.3, more: Partial<Big> = {}): Draw => r => {
  const k = LEGENDS[kind], flies = kind === 4, on = act === CALM || act === GO;
  where(null, k.needs, k.pace, flies ? [SOAR, 0, 0, 0, 0, 0, 0, 0, 180] : on ? [act, 0, 0, 0, 0, -4000] : [act, 0, 0, 0, 0], 0, at / TICK, spot);
  giant(r, kind, { ...pose, floor: () => 0, n: 1, look: 0, act, at, rest: spot.rest, v: spot.v, s: spot.s, off: flies ? 1 : 0, t: 7.3 + at, gait: act === GO ? 1 : 0, go: on && !flies ? Math.min(1, spot.v / paceOf(k.pace, act)) : 0, down: 0, lie: 0, alert: act === LOOK ? 1 : 0, warn: 0, spread: flies ? 1 : 0, turn: 0, lean: kind === 3 ? 1 : 0, climb: 0, wet: 0, load: null, far: 0, hurt: 0, cross: 0, over: false, coat: NONE, ...more });
};
/** One of the reef's small fish, or several of them, each at a place, turned, and so many times its size. */
export const fish = (kind: FishKind, many: readonly (readonly [x: number, y: number, z: number, turn: number, k: number])[] = [[0, 0, 0, 0, 1]]): Draw => r => {
  for (const [x, y, z, turn, k] of many) { r.push().move(x, y, z).ry(turn).scale(k); for (const [w, h, d, c, a = 0, b = 0, e = 0, p = 0, q = 0, s = 0] of partsOf(kind)) r.push().move(a, b, e).rx(p).ry(q).rz(s).box(w, h, d, c).pop(); r.pop(); }
};
/** One of what comes up on a line, by its name in parklife/fish.ts: leaping, or lying `lift` metres up. */
export const caught = (id: string, size = 0.4, wriggle = 0.12, lift?: number): Draw => r => {
  const i = catchOf(id);
  r.push(); if (lift === undefined) r.rx(-0.42); else r.move(0, lift, 0); catching(r, i, size, wriggle); r.pop();
};
/** A gull, sitting or on the wing, and how far through a beat. */
export const gull = (spread = 0, beat = 0, x = 0, y = 0, z = 0, i = 2): Draw => r => { r.push().move(x, y, z); bird(r, 'gulls', i, 1.1, spread, beat, 0); r.pop(); };
/** Drawn from its middle: anything of life-models.ts. */
export const swims = (f: (r: Rig) => void): Draw => r => { r.push(); f(r); r.pop(); };
