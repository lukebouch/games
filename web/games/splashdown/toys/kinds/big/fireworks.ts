// A bigger toy, worth a walk and heard or seen from a long way off: fireworks over the whole island.
import type { Rig } from '../../../../../kit/three/rig.ts';
import {
  BOARD,
  both,
  CREAM,
  during,
  ease,
  hash,
  INK,
  IRON,
  ORANGE,
  PARTY,
  RED,
  TAU,
  WHITE,
  WOOD,
  word,
  YELLOW,
} from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind, Look } from '../../toy.ts';

/** Seconds that the fuse burns, how many rockets there are, seconds from each to the next and until all is dark. */
const FUSE = 2.4;
const ROCKETS = 34;
const EVERY = 0.62;
const SHOW = FUSE + ROCKETS * EVERY + 4;

/** Seconds from a burst until the last of it has faded, and how many sparks are in one. */
const FADES = 2.6;
const SPARKS = 60;
/** The kinds of burst that aren't a ball: a ring, one ball in another, and a palm. */
const RING = 1;
const DOUBLE = 2;
const PALM = 3;

/**
 * One rocket of a display: when it goes up, how long it climbs, how high and where from. The first few go up from the
 * box itself.
 */
function rocket(i: number, seed: number) {
  const near = i % 4 === 0;
  const a = hash(i, seed) * TAU;
  const d = near ? hash(i, seed + 1) * 8 : 30 + hash(i, seed + 1) * 220;
  return {
    at: FUSE + i * EVERY + hash(i, seed + 2) * 0.4,
    climb: 1.5,
    up: 48 + hash(i, seed + 3) * 40,
    x: Math.cos(a) * d,
    z: Math.sin(a) * d,
    size: 0.7 + hash(i, seed + 4) * 0.9,
    how: Math.floor(hash(i, seed + 5) * 4),
  };
}

type Rocket = ReturnType<typeof rocket>;

/** What they come in. */
function crate(r: Rig) {
  r.up(1.8, 0.75, 1.2, BOARD, 0, 0.08, 0).up(1.9, 0.1, 1.3, WOOD).up(1.86, 0.08, 1.26, WOOD, 0, 0.8, 0);
  for (const x of both) {
    for (const z of both) r.up(0.12, 0.9, 0.12, WOOD, x * 0.9, 0, z * 0.6);
  }
  r.box(0.9, 0.3, 0.03, RED, 0, 0.46, 0.62);
  word(r, 'BANG!', 0, 0.46, 0.64, 0.035, WHITE);
}
/** Rockets stood in the box, fewer as they go up: `gone` is how long that has been going on. */
function rockets(r: Rig, gone: number) {
  for (let i = 0; i < 9; i++) {
    if (gone >= FUSE + i * EVERY * 4) continue;
    const x = ((i % 3) - 1) * 0.5;
    const z = (Math.floor(i / 3) - 1) * 0.36;
    const h = 0.55 + ((i * 5) % 3) * 0.14;
    r.push()
      .move(x, 0.86, z)
      .rz((hash(i, 9) - 0.5) * 0.14)
      .up(0.03, h, 0.03, CREAM, 0.08, 0, 0)
      .up(0.17, 0.42, 0.17, PARTY[i % 8], 0, h - 0.22, 0)
      .up(0.18, 0.08, 0.18, WHITE, 0, h - 0.08, 0)
      .up(0.13, 0.08, 0.13, YELLOW, 0, h + 0.2, 0)
      .up(0.07, 0.08, 0.07, YELLOW, 0, h + 0.28, 0)
      .pop();
  }
}
/** On its post, its door on one hinge with a flame painted on it, and the fuse from it to the box. */
function fuseBox(r: Rig, open: boolean) {
  r.up(0.12, 0.75, 0.12, IRON, 1.15, 0, 0.3)
    .up(0.52, 0.62, 0.24, RED, 1.15, 0.62, 0.3)
    .up(0.58, 0.05, 0.32, INK, 1.15, 1.24, 0.3);
  r.push()
    .move(0.9, 0.93, 0.43)
    .ry(open ? -2 : -0.15)
    .box(0.48, 0.52, 0.03, '#d8372a', 0.24, 0, 0)
    .box(0.16, 0.2, 0.02, YELLOW, 0.24, -0.02, 0.025)
    .box(0.1, 0.12, 0.02, ORANGE, 0.24, -0.05, 0.035)
    .box(0.08, 0.1, 0.02, YELLOW, 0.27, 0.11, 0.025)
    .pop();
  const burnt = open ? INK : CREAM;
  r.push()
    .move(1.1, 0.12, 0.62)
    .ry(0.5)
    .box(0.05, 0.05, 0.6, burnt, -0.08, 0, 0)
    .pop()
    .box(0.6, 0.05, 0.05, burnt, 0.7, 0.12, 0.78);
}
/** Sparks along the fuse as it burns. */
function fuse(r: Rig, s: Look) {
  s.lit(true);
  const k = s.age / FUSE;
  const x = 1.15 - k * 1.3;
  const y = k < 0.3 ? 0.7 - k * 2 : 0.14 + Math.max(0, k - 0.7) * 2.4;
  for (let i = 0; i < 9; i++) {
    const f = hash(i, Math.floor(s.age * 24));
    const a = f * TAU;
    const q = 0.05 + hash(i, 3) * 0.05;
    const up = hash(i, Math.floor(s.age * 20)) * 0.3;
    r.box(q, q, q, i % 3 ? '#ffe36a' : WHITE, x + Math.cos(a) * 0.2 * f, y + up, 0.74 + Math.sin(a) * 0.2);
  }
  s.lit(false);
}

/** A rocket `t` seconds on its way up, and the sparks after it. */
function climbing(r: Rig, q: Rocket, i: number, t: number) {
  const k = t / q.climb;
  const y = q.up * (1 - (1 - k) ** 2);
  const x = q.x + Math.sin(t * 9 + i) * 0.4;
  r.box(1.1, 2.2, 1.1, '#fff2b0', x, y, q.z);
  for (let j = 1; j < 6; j++) {
    const wide = 1.1 - j * 0.16;
    r.box(wide, 2.2, wide, j & 1 ? ORANGE : YELLOW, x, y - j * 2.3, q.z);
  }
}
/** Its burst, `a` seconds after it went off. */
function burst(r: Rig, q: Rocket, i: number, a: number, s: Pick<Look, 'i' | 'c'>) {
  const c = i % 3 ? PARTY[(i * 5 + s.i) % 8] : s.c;
  const c2 = PARTY[(i * 3 + 2) % 8];
  const open = 1 - Math.exp(-a * 3.2);
  const fade = 1 - ease(a, 1.5, 1.1);
  if (a < 0.16) {
    const z = 9 * q.size * (1 - a / 0.2);
    r.push().move(q.x, q.up, q.z).ry(i).box(z, z, z, '#ffffff').rx(0.8).rz(0.8).box(z, z, z, '#fff6c8').pop();
  }
  const ring = q.how === RING;
  const palm = q.how === PALM;
  const d = 21 * q.size * open;
  const drop = a * a * (palm ? 3.4 : 1.7);
  const size = (2.3 - 0.8 * open) * fade * (0.6 + q.size * 0.5);
  for (let j = 0; j < SPARKS; j++) {
    // Evenly over a ball, unless it is one of the others.
    const v = 1 - (2 * (j + 0.5)) / SPARKS;
    const inner = q.how === DOUBLE && j % 3 === 0 ? 0.45 : 1;
    let x: number;
    let y: number;
    let z: number;
    if (ring) {
      const round = (j / SPARKS) * TAU;
      x = Math.cos(round) * inner;
      y = Math.sin(round) * 0.35 * inner;
      z = Math.sin(round) * inner;
    } else {
      const h = Math.sqrt(1 - v * v);
      const th = j * 2.39996;
      x = Math.cos(th) * h * inner;
      y = (palm ? Math.abs(v) * 0.9 : v) * inner;
      z = Math.sin(th) * h * inner;
    }
    const twinkle = palm && a > 0.8 && hash(j, Math.floor(a * 12)) < 0.4 ? 0.3 : 1;
    const wide = size * twinkle;
    const own = inner < 1 ? c2 : c;
    r.box(wide, wide * 1.5, wide, a < 0.12 ? WHITE : own, q.x + x * d, q.up + y * d - drop, q.z + z * d);
  }
}

/** A single shell, relative to its launch pad. The carnival sets off its own small display
 * over the park, using the same shells as the fireworks toy. */
export function shell(r: Rig, i: number, t: number) {
  const q = rocket(i, 23);
  q.x = q.z = 0;
  if (t < 0 || t > q.climb + FADES) return;
  if (t < q.climb) climbing(r, q, i, t);
  else burst(r, q, i, t - q.climb, { i: 23, c: '#ffb145' });
}

export const fireworks: Kind = {
  name: 'fireworks',
  big: true,
  where: [
    {
      n: 1,
      at: [
        'Sea Fort',
        'Stilt Town',
        'Dry Gulch',
        'Granite Valley',
        'Lighthouse Point',
        'Harvest Farm',
        'Boardwalk Park',
      ],
      room: 1.3,
      tall: 2.2,
    },
    { n: 1, at: ['Boardwalk Park', 'Mirror Lake', 'Geyser Basin', 'The Maze'], room: 1.3, tall: 2.2 },
  ],
  holds: t =>
    t.n
      ? [[0, 0.55, 0, 1.9, 1.1, 1.3]]
      : [
          [0, 0.75, 0, 1.9, 1.6, 1.3],
          [1.15, 0.9, 0.35, 0.6, 0.7, 0.5],
        ],
  solid: [
    [-0.45, 0, 0.55, 1.2],
    [0.45, 0, 0.55, 1.2],
  ],
  rest: 1,
  size: 1.7,
  shade: 2.4,
  seen: 110,
  clean: true,
  does(t, _, __, w) {
    if (t.n) {
      t.t = t.mind[0];
      return;
    }
    t.n = 1;
    t.mind[0] = t.t;
    w.later(SHOW - 4, () =>
      w.pay(t, ...(w.host.rnd() < 0.4 ? ['rpg' as const] : ['grenades' as const, 'grenades' as const]), 'grenades'),
    );
  },
  look(r, s) {
    crate(r);
    rockets(r, s.n ? Math.min(s.age, SHOW) : 0);
    fuseBox(r, !!s.n);
    if (s.age < FUSE) fuse(r, s);
  },
  hear(_, fx) {
    fx.play(sounds.after([0, sounds.clunk], [0.1, sounds.fizz(FUSE)]), 1.2, 90);
  },
  runs(s, fx, dt) {
    for (let i = 0; i < ROCKETS; i++) {
      const q = rocket(i, s.i);
      const t = s.age - q.at;
      if (during(t, 0, dt)) {
        if (i % 4 === 0) fx.play(sounds.whoosh, 1, 120);
      } else if (during(t, q.climb, q.climb + dt)) fx.from(q.x, q.up, q.z, sounds.bang(q.size * 0.7), 1.5, 700);
    }
  },
  sky: {
    long: SHOW,
    look(r, s) {
      for (let i = 0; i < ROCKETS; i++) {
        const q = rocket(i, s.i);
        const t = s.age - q.at;
        if (t < 0 || t > q.climb + FADES) continue;
        if (t < q.climb) climbing(r, q, i, t);
        else burst(r, q, i, t - q.climb, s);
      }
    },
  },
};
