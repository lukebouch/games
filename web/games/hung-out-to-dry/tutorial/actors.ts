// Who flies in the tutorial's pictures: planes by the game's own physics, with lines out behind them, and what falls off
// those. A film is worked out once, from its beginning, and shown at whatever time is wanted.
import * as land from '../land.ts';
import * as physics from '../physics.ts';
import * as rules from '../rules.ts';
import { Trail, falling } from '../line/line.ts';
import { wash } from './laundry.ts';
import type { Pen } from './pen.ts';
import { plane } from './plane.ts';
import { trail } from './things.ts';

/** Planes are slowed down, as they would be gone in a blink. */
export const SLOW = 0.36;
export type Actor = {
  body: physics.Body;
  kinds: number[];
  trail: Trail;
  hang: number[];
  color: number;
  team?: number;
};
type Start = { x: number; y: number; z: number; yaw: number; color: number; many?: number; team?: number };
/** Someone already flying, so that their line is out behind them. `many` is how much is on it. */
export function actor({ x, y, z, yaw, color, many = 0, team }: Start): Actor {
  const out = new Trail();
  for (let back = 60; back >= 0; back--) out.push(x + Math.sin(yaw) * back, y, z + Math.cos(yaw) * back);
  return {
    body: physics.newBody(x, y, z, yaw),
    kinds: Array.from({ length: many }, (_, i) => i % land.KINDS),
    trail: out,
    hang: [],
    color,
    team,
  };
}
/** One frame of it. */
export function fly({ body, kinds, trail: out, hang }: Actor, control: Partial<physics.Control> = {}) {
  body.n = kinds.length;
  physics.step(body, { ...physics.IDLE, ...control }, SLOW / 60);
  out.push(body.x, body.y, body.z);
  out.hang(body.x, body.y, body.z, kinds.length, hang);
}
/** As they are now, to keep. */
export const still = (a: Actor): Actor => ({ ...a, body: { ...a.body }, kinds: [...a.kinds], hang: [...a.hang] });
export function draw(pen: Pen, { body, hang, kinds, color, team }: Actor, t: number) {
  trail(pen, body, hang, kinds, t);
  plane(pen, body, color, team === undefined ? undefined : rules.TEAM_COLORS[team]);
}
/** Where piece `i` of their line is. */
export const pieceAt = ({ hang }: Actor, i: number) => ({ x: hang[3 + i * 3], y: hang[4 + i * 3], z: hang[5 + i * 3] });
/** What falls off a line from piece `from`. Their ids go on from `id`. */
export const spill = (a: Actor, from: number, t: number, id = 0): rules.Loose[] =>
  a.kinds.splice(from).map((kind, i) => ({
    id: id + i + 1,
    kind,
    ...pieceAt(a, from + i),
    vx: ((i % 3) - 1) * 3,
    vz: (i % 2) * 3,
    t: t * SLOW,
  }));
export function drop(pen: Pen, piece: rules.Loose, t: number) {
  const { x, y, z } = falling(piece, t * SLOW);
  wash(pen, { kind: piece.kind, way: 0, size: 1.9, lean: Math.sin(t * 4 + piece.id) * 0.4 }, x, y, z);
}
