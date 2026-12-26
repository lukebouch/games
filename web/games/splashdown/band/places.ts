// Where people can sit and where the instruments were left, worked out from the island as it stands when a match
// starts, so that whatever is built or moved on it brings its own places along. Only the server asks, and what it finds
// is tried against the world first: whatever isn't as expected is left out.
import { angle, shuffle } from '../../../kit/math.ts';
import { cast, lieAt, overlaps, sees, waterAt, type World } from '../../../engine/world.ts';
import { fits } from '../../../engine/body.ts';
import { spin } from '../../../engine/kit.ts';
import type { Placed } from '../../../engine/level.ts';
import level from '../levels/island.json' with { type: 'json' };
import { level as flat } from '../parklife/ground.ts';
import { LOOT } from '../places.ts';
import { taken } from '../folk/ground.ts';
import { inTheWay } from '../railway/line.ts';
import { MAKES, PLANK, POSES, type PoseName } from './company.ts';
import type { Kind } from './kinds.ts';

const PIECES = (level as unknown as { pieces: Placed[] }).pieces;
const Q = Math.PI / 2;
/**
 * Somewhere to sit: the middle of what they sit on, its top, and the way they face, or null for whichever way they were
 * looking. `out` is how far in front of that their feet are kept, so that they are clear of its back, and `down` that
 * they stand on the ground before it, as it isn't really there.
 */
export type Sit = {
  pose: number;
  x: number;
  y: number;
  z: number;
  yaw: number | null;
  fx: number;
  fy: number;
  fz: number;
  /** Which of `made` it is part of, or 1 or -1 for which way its swing goes. */ of: number;
};
type Made = readonly [make: number, x: number, y: number, z: number, yaw: number];
/** Whether the sea is within a few steps. */
const ashore = (w: World, x: number, z: number) => {
  for (let a = 0; a < 6.2; a += 0.78) {
    if (waterAt(w, x + Math.sin(a) * 9, -0.9, z + Math.cos(a) * 9) !== undefined) return true;
  }
  return false;
};
/** The yaw of someone who looks that way: 0 is north, and it grows to the left. */
export const toward = (dx: number, dz: number) => Math.atan2(-dx, -dz);
const named = (name: string) => PIECES.filter(p => p.piece === name);
const num = (p: Placed, key: string, or: number) => Number((p.set as Record<string, unknown> | undefined)?.[key] ?? or);
/** The floor under a spot, no more than `down` metres below `y`. */
function floor(w: World, x: number, y: number, z: number, down = 3): number | null {
  const h = cast(w, x, y, z, 0, -1, 0, down);
  return h && h.dist > 1e-4 ? h.y : null;
}

/**
 * On part of a piece: `x` and `z` from its middle, the way they face there, and how high it should be over the ground,
 * at the least and the most. `out` is how far before it their feet are kept.
 */
function on(
  w: World,
  out: Sit[],
  p: Placed,
  pose: PoseName,
  x: number,
  z: number,
  yaw: number | null,
  low: number,
  high: number,
  before = 0,
  of = 0,
) {
  const t = p.turn ?? 0;
  const [dx, dz] = spin(x, z, t);
  const X = p.x + dx;
  const Z = p.z + dz;
  const face = yaw === null ? null : angle(yaw - t * Q);
  const g = lieAt(w, p.x, p.z) + (p.y ?? 0);
  const top = floor(w, X, g + high + 0.15, Z, high - low + 0.3);
  if (top === null || top < g + low - 0.1) return;
  const fx = X - (face === null ? 0 : Math.sin(face) * before);
  const fz = Z - (face === null ? 0 : Math.cos(face) * before);
  if (!fits(w, fx, top + 0.03, fz) || waterAt(w, fx, top + 0.05, fz) !== undefined) return;
  out.push({ pose: POSES.indexOf(pose), x: X, y: top, z: Z, yaw: face, fx, fy: top, fz, of });
}
const found = new WeakMap<object, Sit[]>();
/**
 * Everywhere on the island to sit, but for what is built over this match. Its own parts are all there is to go by, so
 * the rest is the same for every match.
 */
export function sits(w: World): Sit[] {
  const own = w.under ?? w;
  const had = found.get(own.terrain);
  const all = had ?? seats(own);
  if (!had) found.set(own.terrain, all);
  return own === w ? all : all.filter(s => stays(w, own, s));
}
/** Whether they can still sit there, with whatever has been put up on the island since. */
function stays(w: World, own: World, { pose, x, y, z, yaw, fx, fy, fz }: Sit): boolean {
  const full = (v: World) => overlaps(v, x - 0.3, y + 0.05, z - 0.3, x + 0.3, y + 1.3, z + 0.3);
  return (
    fits(w, fx, fy + 0.03, fz) &&
    waterAt(w, fx, fy + 0.05, fz) === undefined &&
    (!full(w) || full(own)) &&
    (pose !== POSES.indexOf('edge') || hangs(w, { x, y, z, yaw }))
  );
}
/** Nobody hangs their feet over dry land. */
const hangs = (w: World, s: Pick<Sit, 'x' | 'y' | 'z' | 'yaw'>) =>
  cast(w, s.x - Math.sin(s.yaw!) * 0.75, s.y + 0.4, s.z - Math.cos(s.yaw!) * 0.75, 0, -1, 0, 1.2) === null;
function seats(w: World): Sit[] {
  const all: Sit[] = [];
  const S = Math.PI;
  for (const p of named('bench')) {
    for (const x of [-0.5, 0.5]) on(w, all, p, 'bench', x, 0.06, S, 0.4, 0.6, 0.12);
  }
  for (const p of named('picnic-table')) {
    for (const s of [-1, 1]) {
      for (const x of [-0.6, 0.6]) on(w, all, p, 'table', x, s * 1.05, s < 0 ? S : 0, 0.4, 0.6, -0.04);
    }
  }
  for (const p of named('beach-umbrella')) {
    for (const x of [-1.72, 1.72]) on(w, all, p, 'lounge', x, 1.35, S, 0.4, 0.6);
  }
  for (const p of named('dugout')) {
    for (const x of [-2.6, 0, 2.6]) on(w, all, p, 'bench', x, -0.9, S, 0.4, 0.6, 0.06);
  }
  for (const p of named('chapel')) {
    for (const s of [-1, 1]) {
      for (let n = 0; n < 4; n++) {
        for (const x of [1.9, 3.2]) on(w, all, p, 'pew', s * x, 3.4 - n * 1.8, 0, 0.4, 0.6, 0.06);
      }
    }
  }
  for (const p of named('fallen-log')) {
    const l = num(p, 'l', 8);
    for (let x = -l / 2 + 0.8; x <= l / 2 - 0.7; x += 1.1) on(w, all, p, 'log', x, 0, null, 0.6, 0.95);
  }
  for (const p of named('stump')) {
    if (num(p, 'k', 1) <= 1.4) on(w, all, p, 'log', 0, 0, null, 0.6, 1.1);
  }
  // Off the end of whatever stands out over the water.
  for (const p of named('jetty')) {
    const l = num(p, 'l', 12);
    const h = num(p, 'h', 1.3);
    const half = num(p, 'w', 3) / 2;
    for (const x of half > 2 ? [-2.2, -1.1, 1.1, 2.2] : [-0.72, 0.72])
      on(w, all, p, 'edge', x, l - 0.3, S, h - 3, h + 3);
  }
  for (const p of named('boat-dock')) {
    const l = num(p, 'l', 16);
    for (const x of [-0.75, 0.75]) on(w, all, p, 'edge', x, l / 2 - 0.3, S, -3, 3);
  }
  // What swings and rocks says itself where it hangs from. There is nothing of it for the world to know of, so their
  // feet are kept on the ground under it.
  for (const { axle } of w.boxes) {
    if (axle?.kind !== 'rock' || all.some(s => s.x === axle.x && s.z === axle.z)) continue;
    const swing = axle.swing === 0.22 && axle.rate === 1.5;
    const y =
      swing || (axle.swing === 0.12 && axle.rate === 1.6)
        ? floor(w, axle.x, axle.y - (swing ? 3.1 : -0.6), axle.z, 2.6)
        : null;
    if (y !== null && fits(w, axle.x, y + 0.03, axle.z))
      all.push({
        pose: POSES.indexOf(swing ? 'swing' : 'rocker'),
        x: axle.x,
        y: swing ? axle.y - 4.1 : y + 0.46,
        z: axle.z,
        yaw: angle(swing ? S + axle.yaw : S + axle.yaw - Q),
        fx: axle.x,
        fy: y,
        fz: axle.z,
        of: -1,
      });
  }
  return all.filter(s => s.pose !== POSES.indexOf('edge') || hangs(w, s));
}

type Box = World['boxes'][number];
/** Whatever of the island's own can be walked through, by the PATCH metres it is over. */
const airy = new WeakMap<object, Map<number, Box[]>>();
const PATCH = 8;
/**
 * Whether something is there that can be walked through but would be in their face, such as standing corn. The room a
 * `form` takes is not, being mostly air.
 */
function grown(w: World, x: number, y: number, z: number, room: number): boolean {
  const own = w.under ?? w;
  const near = (b: Box) =>
    !b.form &&
    b.x0 < x + room &&
    b.x1 > x - room &&
    b.z0 < z + room &&
    b.z1 > z - room &&
    b.y0 < y + 1.8 &&
    b.y1 > y + 0.35;
  let all = airy.get(own.terrain);
  if (!all) {
    airy.set(own.terrain, (all = new Map()));
    for (const b of own.boxes) {
      if (b.deco && b.y1 - b.y0 > 0.2) {
        for (let i = Math.floor(b.x0 / PATCH); i * PATCH < b.x1; i++) {
          for (let k = Math.floor(b.z0 / PATCH); k * PATCH < b.z1; k++) {
            const at = i * 4096 + k;
            const had = all.get(at);
            if (had) had.push(b);
            else all.set(at, [b]);
          }
        }
      }
    }
  }
  for (let i = Math.floor((x - room) / PATCH); i * PATCH < x + room; i++) {
    for (let k = Math.floor((z - room) / PATCH); k * PATCH < z + room; k++) {
      if (all.get(i * 4096 + k)?.some(near)) return true;
    }
  }
  // What was put up for the match comes after all the island's.
  for (let i = own.boxes.length; i < w.boxes.length; i++) {
    if (w.boxes[i].deco && near(w.boxes[i])) return true;
  }
  return false;
}
/**
 * Somewhere level for `room` metres round, between `near` and `far` metres of a place, that can be seen from it, off
 * the railway line and with nothing in it that is anybody's.
 */
function spare(
  w: World,
  x: number,
  z: number,
  near: number,
  far: number,
  room: number,
  rnd: () => number,
  not: readonly { x: number; z: number; r: number }[],
  tries = 90,
): { x: number; y: number; z: number } | null {
  const g = floor(w, x, lieAt(w, x, z) + 2.4, z, 4);
  if (g === null) return null;
  for (let n = 0; n < tries; n++) {
    const a = rnd() * Math.PI * 2;
    const d = near + (far - near) * Math.sqrt(rnd());
    const X = x + Math.sin(a) * d;
    const Z = z + Math.cos(a) * d;
    const y = floor(w, X, g + 1.7, Z, 3.4);
    if (
      y === null ||
      inTheWay(X, y, Z, room) ||
      not.some(o => (o.x - X) ** 2 + (o.z - Z) ** 2 < (o.r + room) ** 2) ||
      LOOT.some(l => Math.abs(l[0] - X) < 1.1 && Math.abs(l[2] - Z) < 1.1 && Math.abs(l[1] - y) < 2)
    )
      continue;
    if (
      flat(w, { x: X, y, z: Z }, room) &&
      !taken(w, X, y, Z) &&
      sees(w, x, g + 1.5, z, X, y + 1.2, Z) &&
      !grown(w, X, y, Z, room)
    )
      return { x: X, y, z: Z };
  }
  return null;
}
/**
 * What there is this match to sit on that the island hasn't got: a throne in the Sea Fort, a couple of seesaws and some
 * rocking chairs out on porches.
 */
export function make(w: World, rnd: () => number): { made: Made[]; sits: Sit[] } {
  const made: Made[] = [];
  const all: Sit[] = [];
  const add = (make: (typeof MAKES)[number], x: number, y: number, z: number, yaw: number) =>
    made.push([MAKES.indexOf(make), x, y, z, yaw]) - 1;
  for (const p of named('sea-fort')) {
    const [dx, dz] = spin(0, -12.2, p.turn ?? 0);
    const x = p.x + dx;
    const z = p.z + dz;
    const y = floor(w, x, lieAt(w, p.x, p.z) + (p.y ?? 0) + 7, z, 2.5);
    const yaw = angle(Math.PI - (p.turn ?? 0) * Q);
    if (y !== null && flat(w, { x, y, z }, 0.8)) {
      const of = add('throne', x, y, z, yaw);
      all.push({
        pose: POSES.indexOf('throne'),
        x,
        y: y + 0.62,
        z,
        yaw,
        fx: x - Math.sin(yaw) * 0.55,
        fy: y,
        fz: z - Math.cos(yaw) * 0.55,
        of,
      });
    }
  }
  const near = shuffle(
    [
      [-66, -52],
      [18, -72],
      [150, 160],
      [8, -21],
      [170, -128],
      [96, 100],
      [-45, 66],
    ] as const,
    rnd,
  );
  for (const [x, z] of near) {
    if (made.filter(m => m[0] === 1).length > 1) break;
    const at = spare(w, x, z, 3, 26, 2, rnd, []);
    const yaw = rnd() * Math.PI * 2;
    if (!at) continue;
    const of = add('seesaw', at.x, at.y, at.z, yaw);
    for (const s of [-1, 1]) {
      const X = at.x + Math.sin(yaw) * PLANK.out * s;
      const Z = at.z + Math.cos(yaw) * PLANK.out * s;
      all.push({
        pose: POSES.indexOf('seesaw'),
        x: X,
        y: at.y + PLANK.up,
        z: Z,
        yaw: angle(yaw + (s > 0 ? 0 : Math.PI)),
        fx: X,
        fy: at.y,
        fz: Z,
        of,
      });
    }
  }
  let chairs = 0;
  for (const p of shuffle(named('park-house'), rnd)) {
    const set = p.set as { porch?: string; w?: number; d?: number; balcony?: boolean } | undefined;
    const t = p.turn ?? 0;
    if (chairs > 3 || (set?.porch !== 's' && set?.porch !== 'both') || set.balcony) continue;
    const s = rnd() < 0.5 ? -1 : 1;
    const [dx, dz] = spin(s * ((set.w ?? 8) / 2 - 1.1), (set.d ?? 6) / 2 + 0.95, t);
    const x = p.x + dx;
    const z = p.z + dz;
    const y = floor(w, x, lieAt(w, p.x, p.z) + (p.y ?? 0) + 1.6, z, 2.4);
    const yaw = angle(Math.PI - t * Q);
    if (y === null || !flat(w, { x, y, z }, 0.42) || taken(w, x, y, z) || !cast(w, x, y + 1.9, z, 0, 1, 0, 3)) continue;
    const of = add('rocker', x, y, z, yaw);
    chairs++;
    all.push({ pose: POSES.indexOf('rocker'), x, y: y + 0.46, z, yaw, fx: x, fy: y, fz: z, of });
  }
  return { made, sits: all };
}

/** An instrument left somewhere, and where whoever plays it stands or sits. */
export type Left = { kind: Kind; x: number; y: number; z: number; yaw: number; look: number };
/**
 * Where people would have been playing together, by what is there: the piece, how far round it, and what they would
 * have brought. The first few of those are the likeliest.
 */
const GATHER: readonly {
  at: string;
  from: readonly [x: number, z: number];
  near: number;
  far: number;
  of: readonly Kind[];
}[] = [
  { at: 'campfire', from: [0, 0], near: 1.9, far: 4.2, of: ['guitar', 'fiddle', 'bass', 'washboard', 'accordion'] },
  { at: 'saloon', from: [0, 11.5], near: 0.4, far: 5, of: ['bass', 'washboard', 'guitar', 'fiddle'] },
  { at: 'red-barn', from: [0, 12.5], near: 0.4, far: 5.5, of: ['fiddle', 'guitar', 'bass', 'accordion'] },
  { at: 'lost-temple', from: [0, 18], near: 1, far: 6.5, of: ['drums', 'pan', 'conch', 'accordion'] },
  { at: 'beach-umbrella', from: [0, 6], near: 1, far: 6, of: ['pan', 'drums', 'guitar', 'bass'] },
  { at: 'fish-auction', from: [0, 0], near: 1, far: 11, of: ['accordion', 'washboard', 'fiddle', 'bass'] },
  { at: 'plaza-fountain', from: [0, 0], near: 3, far: 8, of: ['accordion', 'pan', 'bass', 'fiddle'] },
  { at: 'great-lodge', from: [0, 10], near: 0.5, far: 6, of: ['accordion', 'guitar', 'fiddle', 'bass'] },
];
/** And where one alone would be. */
const LONE: Partial<Record<Kind, readonly (readonly [piece: string, x: number, z: number, far: number])[]>> = {
  guitar: [
    ['castaway-camp', 0, 0, 6],
    ['camper-trailer', 0, 4, 5],
    ['swing-tree', 4, 2, 5],
    ['canvas-tent', 0, 4, 4],
  ],
  bass: [
    ['frontier-shop', 0, 7, 5],
    ['grandstand', 0, 6, 5],
  ],
  washboard: [
    ['sawmill', 0, 9, 7],
    ['sluice-box', 0, 3, 5],
    ['cottage', 0, 6, 5],
  ],
  pan: [
    ['lifeguard-tower', 0, 4, 6],
    ['beach-huts', 0, 5, 5],
    ['pirate-wreck', 0, 12, 9],
  ],
  fiddle: [
    ['hay-barn', 0, 9, 5],
    ['cottage', 0, 6, 5],
    ['feast-table', 0, 3, 4],
  ],
  alphorn: [
    ['summit-cross', 0, 2, 7],
    ['fire-lookout', 0, 4, 8],
    ['park-lookout', 0, 6, 8],
    ['observatory', 0, 10, 8],
  ],
  organ: [['chapel', 2.2, -4.35, 0.5]],
  drums: [
    ['standing-stones', 0, 0, 5],
    ['castaway-camp', 0, 0, 7],
    ['fallen-colossus', 0, 8, 8],
  ],
  accordion: [
    ['lighthouse', 0, 8, 7],
    ['fishing-spot', 0, 0, 5],
  ],
  conch: [
    ['lighthouse', 0, 10, 14],
    ['skull-rock', 0, 9, 12],
    ['sea-cave', 0, 4, 10],
    ['pirate-wreck', 0, 14, 12],
    ['steamer-wreck', 0, 12, 14],
  ],
};
/** How much room each needs round whoever plays it, in metres. */
export const ROOM: Record<Kind, number> = {
  guitar: 0.7,
  bass: 0.7,
  washboard: 0.65,
  pan: 0.85,
  fiddle: 0.6,
  alphorn: 1,
  organ: 0.6,
  drums: 1.05,
  accordion: 0.6,
  conch: 0.65,
};
/** Deals out a match's instruments: two or three places with enough of them for a band, and the rest here and there. */
export function deal(w: World, rnd: () => number, not: readonly { x: number; z: number; r: number }[] = []): Left[] {
  const all: Left[] = [];
  const busy = [...not];
  const looks = () => Math.floor(rnd() * 4);
  const put = (kind: Kind, at: { x: number; y: number; z: number }, yaw: number) => {
    all.push({ kind, ...at, yaw, look: looks() });
    busy.push({ x: at.x, z: at.z, r: ROOM[kind] });
  };
  const spots = shuffle(
    GATHER.flatMap(g =>
      named(g.at)
        .slice(0, g.at === 'beach-umbrella' ? 12 : 99)
        .map(p => ({ g, p })),
    ),
    rnd,
  );
  const gone = new Set<string>();
  let bands = 0;
  for (const { g, p } of spots) {
    if (bands === 3 || gone.has(g.at)) continue;
    const [dx, dz] = spin(...g.from, p.turn ?? 0);
    const x = p.x + dx;
    const z = p.z + dz;
    const kinds = g.of.filter((_, i) => i < 2 || rnd() < 0.75).slice(0, 4);
    const got: [Kind, { x: number; y: number; z: number }][] = [];
    const near = [...busy];
    for (const kind of kinds) {
      const at = spare(w, x, z, g.near, g.far, ROOM[kind], rnd, near);
      if (at) {
        got.push([kind, at]);
        near.push({ x: at.x, z: at.z, r: ROOM[kind] + 0.25 });
      }
    }
    if (got.length < 2) continue;
    // Turned to each other, and a little out to whoever may be listening.
    gone.add(g.at);
    bands++;
    const mx = got.reduce((s, q) => s + q[1].x, 0) / got.length;
    const mz = got.reduce((s, q) => s + q[1].z, 0) / got.length;
    const fire = g.at === 'campfire';
    for (const [kind, at] of got)
      put(kind, at, toward((fire ? p.x : mx) - at.x + 0.01, (fire ? p.z : mz) - at.z + (fire ? 0 : 1.2)));
  }
  // The island's own alphorn is always there to be blown.
  for (const p of named('alphorn')) {
    const horn = w.boxes.find(
      b => b.voice === 'alphorn' && Math.hypot((b.x0 + b.x1) / 2 - p.x, (b.z0 + b.z1) / 2 - p.z) < 3,
    );
    const [dx, dz] = spin(-2.15, 0, p.turn ?? 0);
    const [fx, fz] = spin(1, 0, p.turn ?? 0);
    const x = p.x + dx;
    const z = p.z + dz;
    const y = horn ? floor(w, x, horn.y0 + 1, z, 2.2) : null;
    if (y !== null && fits(w, x, y + 0.03, z)) all.push({ kind: 'alphorn', x, y, z, yaw: toward(fx, fz), look: -1 });
  }
  for (const kind of shuffle(Object.keys(LONE) as Kind[], rnd)) {
    const had = all.some(q => q.kind === kind && q.look >= 0);
    if ((had && rnd() < 0.7) || (kind !== 'organ' && rnd() < 0.15)) continue;
    for (const [piece, x, z, far] of shuffle(LONE[kind]!, rnd)) {
      const of = named(piece);
      if (!of.length) continue;
      const p = of[Math.floor(rnd() * of.length)];
      const [dx, dz] = spin(x, z, p.turn ?? 0);
      const X = p.x + dx;
      const Z = p.z + dz;
      const at = kind === 'organ' ? indoors(w, p, X, Z) : spare(w, X, Z, 0, far, ROOM[kind], rnd, busy);
      if (!at || (kind === 'conch' && !ashore(w, at.x, at.z))) continue;
      if (kind === 'alphorn') {
        const yaw = outward(w, at);
        if (yaw === null) continue;
        put(kind, at, yaw);
        break;
      }
      const out = Math.hypot(at.x - p.x, at.z - p.z) > 1.5;
      put(
        kind,
        at,
        kind === 'organ'
          ? angle(0 - (p.turn ?? 0) * Q)
          : kind === 'conch'
            ? toward(at.x, at.z)
            : toward(...(out ? ([at.x - p.x, at.z - p.z] as const) : ([0, 1] as const))),
      );
      break;
    }
  }
  return all;
}
/**
 * Which way something three metres long can be laid out from there under an open sky, or null if there is none: as near
 * as it can be to away from the middle of the island.
 */
function outward(w: World, { x, y, z }: { x: number; y: number; z: number }): number | null {
  if (cast(w, x, y + 1.9, z, 0, 1, 0, 9)) return null;
  for (let n = 0; n < 12; n++) {
    const yaw = angle(toward(x, z) + (Math.ceil(n / 2) * (n & 1 ? 1 : -1) * Math.PI) / 6);
    const dx = -Math.sin(yaw);
    const dz = -Math.cos(yaw);
    if (
      [-0.35, 0, 0.35].every(side => !cast(w, x - dz * side, y + 0.75, z + dx * side, dx, 0, dz, 3.7)) &&
      [1.2, 2.2, 3.1].every(d => {
        const g = floor(w, x + dx * d, y + 1.2, z + dz * d, 1.8);
        return g !== null && Math.abs(g - y) < 0.3;
      })
    )
      return yaw;
  }
  return null;
}
/** Against a wall inside, where there is no room for anybody else. */
function indoors(w: World, p: Placed, x: number, z: number) {
  const y = floor(w, x, lieAt(w, p.x, p.z) + (p.y ?? 0) + 1.8, z, 2.6);
  return y !== null && fits(w, x, y + 0.03, z) ? { x, y, z } : null;
}
