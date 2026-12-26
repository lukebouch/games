// The bigger things: worth a walk, heard or seen from a long way off, and paid for in everyone knowing where you are.
import type { Rig } from '../../../../kit/three/rig.ts';
import { TICK } from '../../../../shared/protocol.ts';
import type { Kind as Find } from '../../gear.ts';
import * as S from '../sounds.ts';
import { GONE, out, type Hold, type Kind, type Toy, type Works } from '../toy.ts';
import {
  BLUE,
  BOARD,
  BRASS,
  CREAM,
  DARK,
  GOLD,
  GREEN,
  INK,
  IRON,
  ORANGE,
  PARTY,
  PINK,
  PURPLE,
  RED,
  STEEL,
  TAU,
  TEAL,
  WHITE,
  WOOD,
  YELLOW,
  ball,
  both,
  clamp,
  disc,
  drum,
  during,
  ease,
  hash,
  hop,
  spring,
  word,
} from '../craft.ts';

/** What is worth good shooting. */
export const GOOD: readonly Find[] = ['boots', 'wings', 'smock', 'radar', 'hook', 'jets', 'sniper', 'sentry'];
const SMALL: readonly Find[] = ['paint', 'grenades', 'paint'];
/**
 * Everyone within reach of a spot by it loses the gun in their hands, which lands a little way off for whoever is
 * quickest.
 */
function knock(t: Toy, w: Works, x: number, z: number, reach: number) {
  const at = out(t, x, 0, z);
  for (const p of w.host.players) {
    const b = p.body;
    const dx = b.x - at.x;
    const dz = b.z - at.z;
    const d = Math.hypot(dx, dz);
    if (!p.alive || d > reach || Math.abs(b.y - at.y) > 3) continue;
    const gun = w.host.disarm(p);
    const k = d > 0.1 ? 2.6 / d : 0;
    if (gun) w.host.lay(gun.kind, [b.x + dx * k, b.y, b.z + dz * k], gun.n);
  }
}

// ---- The shooting gallery
const DUCKS = 9;
const HALF = 1.95;
const SHOT = 2 ** DUCKS - 1;
/** Seconds to get all of them from the first. */
const TIME = 16;
/**
 * Three rows of three, each going its own way at its own pace: how far along one is, `clock` seconds into the match.
 */
function duckAt(i: number, clock: number): readonly [x: number, y: number, z: number] {
  const row = Math.floor(i / 3);
  const long = 2 * HALF;
  const far = clock * [0.75, 1.05, 1.4][row] + ((i % 3) * long) / 3 + row * 0.4;
  const x = far - Math.floor(far / long) * long - HALF;
  return [row === 1 ? -x : x, 1.38 + row * 0.5, -0.05 - row * 0.32];
}
/** A tin one with a target on it, going the way `w` says and knocked as far over as `tip` says. */
function duck(r: Rig, c: string, w: number, tip: number) {
  r.push()
    .rx(-tip * 1.5)
    .box(0.42, 0.2, 0.06, c, 0, 0.12, 0)
    .box(0.3, 0.1, 0.07, c, -w * 0.02, 0.24, 0)
    .box(0.18, 0.18, 0.07, c, w * 0.16, 0.32, 0)
    .box(0.12, 0.05, 0.06, ORANGE, w * 0.3, 0.3, 0)
    .box(0.03, 0.04, 0.08, INK, w * 0.18, 0.35, 0)
    .box(0.1, 0.12, 0.06, c, -w * 0.24, 0.24, 0);
  disc(r, 0.075, 0.09, WHITE, -w * 0.04, 0.14, 0);
  disc(r, 0.04, 0.1, RED, -w * 0.04, 0.14, 0);
  r.pop();
}
export const gallery: Kind = {
  name: 'shooting gallery',
  big: true,
  where: [{ n: 1, at: ['Boardwalk Park'], room: 2.75, tall: 5 }],
  holds: (t, clock) => [
    ...Array.from({ length: DUCKS }, (_, i): Hold => {
      if ((t.n >> i) & 1) return GONE;
      const [x, y, z] = duckAt(i, clock);
      return [x, y + 0.2, z, 0.5, 0.46, 0.14];
    }),
    [0, 1.6, -1.15, 5, 3.2, 0.2],
    [0, 0.5, 0.75, 4.8, 1, 0.5],
  ],
  solid: [-1.95, -0.98, 0, 0.98, 1.95].map(x => [x, -0.15, 0.95, 3.4] as const),
  rest: 0.04,
  size: 3.4,
  tall: 5,
  shade: 0,
  seen: 150,
  clean: true,
  does(t, _, on, w) {
    // The boards behind only knock, and so does everything once the prize is won and until they come up again.
    if (on >= DUCKS || t.n === SHOT) return;
    if (!t.n) t.mind[0] = w.host.ticks + TIME / TICK;
    t.n |= 1 << on;
    if (t.n !== SHOT) return;
    t.mind[0] = w.host.ticks + 8 / TICK;
    w.pay(t, ...(t.gave++ ? [w.pick(SMALL)] : [w.pick(GOOD), 'grenades' as const, 'paint' as const]));
  },
  /** Up they all come again once the time is out. */
  turn(t, w) {
    if (t.n && w.host.ticks > t.mind[0]) {
      const won = t.n === SHOT;
      t.n = 0;
      t.on = won ? 30 : 31;
      t.t = w.host.ticks;
      w.tell(t);
    }
  },
  look(r, s) {
    const all = s.n === SHOT;
    const party = all && s.age < 8;
    r.up(5, 0.12, 2.3, WOOD, 0, 0, -0.1)
      .up(5, 3.3, 0.1, '#2f8fc9', 0, 0.1, -1.18)
      .up(4.9, 0.5, 0.12, '#5fb4e0', 0, 0.9, -1.14);
    for (const x of both)
      r.up(0.12, 3.3, 2.1, '#2a6fa8', x * 2.44, 0.1, -0.15).up(0.2, 3.5, 0.2, WHITE, x * 2.4, 0, 0.92);
    // The counter, in stripes, with a bucket of balls on it.
    for (let i = 0; i < 8; i++) r.up(0.6, 0.94, 0.1, i & 1 ? WHITE : RED, (i - 3.5) * 0.6, 0.06, 0.92);
    r.up(4.9, 0.09, 0.56, BOARD, 0, 1, 0.74);
    drum(r, 0.16, 0.2, STEEL, 1.09, 1.8, 0.74);
    for (let i = 0; i < 5; i++)
      ball(r, 0.06, PARTY[i], 1.8 + Math.cos(i * 1.3) * 0.08, 1.3, 0.74 + Math.sin(i * 1.3) * 0.08);
    // Painted sun, clouds and hills behind.
    disc(r, 0.42, 0.05, YELLOW, 1.4, 2.75, -1.1);
    for (const [x, y] of [
      [-1.5, 2.8],
      [0.2, 2.6],
    ])
      r.box(0.7, 0.2, 0.05, WHITE, x, y, -1.09).box(0.4, 0.18, 0.05, WHITE, x + 0.1, y + 0.16, -1.09);
    // Waves in three rows, and the ducks going along behind each.
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 10; i++) {
        const y = 1.3 + row * 0.5;
        const z = 0.03 - row * 0.32;
        const up = Math.sin(s.now * 2 + i * 1.1 + row) * 0.025;
        r.box(0.47, 0.16, 0.05, ['#3f9fd8', '#2f86c4', '#2570ab'][row], (i - 4.5) * 0.47, y + up, z).box(
          0.2,
          0.06,
          0.052,
          WHITE,
          (i - 4.5) * 0.47,
          y + 0.08 + up,
          z,
        );
      }
    }
    for (let i = 0; i < DUCKS; i++) {
      const [x, y, z] = duckAt(i, s.clock);
      const row = Math.floor(i / 3);
      const down = (s.n >> i) & 1;
      const tip = down ? Math.min(1, s.since(i) * 7) : s.on >= 30 ? 1 - ease(s.age, 0.3, i * 0.05) : 0;
      if (tip < 1) {
        r.push().move(x, y, z);
        duck(r, [YELLOW, PINK, '#7fd45a'][row], row === 1 ? -1 : 1, tip);
        r.pop();
      }
    }
    // How many they have, and how long is left to get the rest.
    r.up(5.2, 0.62, 0.16, RED, 0, 3.3, 0.96);
    for (const x of both) r.up(0.14, 0.9, 0.14, WOOD, x * 1.2, 3.8, 0.6);
    r.up(3.3, 0.86, 0.12, YELLOW, 0, 4.2, 0.72).up(3.1, 0.68, 0.14, RED, 0, 4.29, 0.73);
    word(r, party && (s.age * 3) % 1 < 0.5 ? 'WINNER!' : 'DUCKS', 0, 4.63, 0.82, party ? 0.095 : 0.12, WHITE);
    let first = 0;
    for (let i = 0; i < DUCKS; i++) {
      if ((s.n >> i) & 1) first = Math.max(first, s.since(i));
    }
    for (let i = 0; i < DUCKS; i++) {
      const on = (s.n >> i) & 1;
      s.lit(!!on);
      r.box(0.16, 0.16, 0.1, on ? GOLD : '#7a5a2a', (i - 4) * 0.26, 3.14, 0.98);
    }
    s.lit(false);
    if (s.n && !all) {
      const k = clamp(1 - first / TIME);
      s.lit(true).box(4.4 * k, 0.05, 0.06, k < 0.3 && (s.now * 4) % 1 < 0.5 ? RED : GREEN, 0, 2.98, 1);
      s.lit(false);
    }
    // An awning, scalloped, and bulbs that chase round it.
    for (let i = 0; i < 9; i++) {
      const c = i & 1 ? WHITE : RED;
      r.push()
        .move((i - 4) * 0.58, 3.95, -0.1)
        .rx(0.12)
        .box(0.58, 0.08, 2.7, c)
        .box(0.58, 0.22, 0.06, c, 0, -0.12, 1.36)
        .box(0.34, 0.1, 0.06, c, 0, -0.27, 1.36)
        .pop();
    }
    for (let i = 0; i < 18; i++) {
      const on = party ? (Math.floor(s.age * 12 + i) & 1) === 1 : Math.floor(s.now * 4 + i) % 3 === 0;
      s.lit(on).box(0.09, 0.09, 0.07, on ? '#fff3b0' : '#c9a860', (i - 8.5) * 0.29, 3.93 - (i & 1) * 0.02, 1.34);
    }
    s.lit(false);
    for (const x of both) {
      r.push().move(x * 2.02, 2.35, 0.6);
      ball(r, 0.17, [PURPLE, TEAL][x > 0 ? 1 : 0], 0, 0, 0);
      ball(r, 0.13, [PURPLE, TEAL][x > 0 ? 1 : 0], 0, 0.24, 0);
      r.box(0.1, 0.08, 0.06, CREAM, 0, 0.21, 0.13);
      for (const e of both)
        r.box(0.08, 0.08, 0.05, [PURPLE, TEAL][x > 0 ? 1 : 0], e * 0.1, 0.37, 0)
          .box(0.03, 0.03, 0.02, INK, e * 0.05, 0.27, 0.14)
          .box(0.08, 0.14, 0.08, [PURPLE, TEAL][x > 0 ? 1 : 0], e * 0.14, -0.16, 0.06);
      r.pop();
    }
  },
  hear(s, fx) {
    if (s.n === SHOT) {
      fx.play(S.after([0, S.tin], [0.1, S.fanfare(true)], [0.4, S.bell(7)]), 1.6, 160);
      for (let i = 0; i < 6; i++) fx.burst((i - 2.5) * 0.8, 3.2, 1.2, PARTY[i], 10, 1.8);
    } else if (s.on === 31) fx.play(S.after([0, S.sorry], [0.7, S.winding(0.5)]), 0.8, 60);
    else if (s.on === 30) fx.play(S.winding(0.5), 0.8, 50);
    else if (s.on >= DUCKS) {
      fx.play(S.wood, 0.8);
    } else {
      let n = 0;
      for (let i = 0; i < DUCKS; i++) n += (s.n >> i) & 1;
      fx.play(S.after([0, S.tin], [0.03, S.ding(n + 1)]), 1, 80);
    }
  },
};

// ---- The high striker
const TALL = 6.6;
const ROUND = 2.8;
/** How far up the light is, 0 to 1. It takes its time at the top. */
const lightAt = (clock: number) => {
  const p = clock / ROUND - Math.floor(clock / ROUND);
  return p < 0.6 ? p / 0.6 : p < 0.76 ? 1 : Math.max(0, 1 - (p - 0.76) / 0.18);
};
/**
 * How far up the puck goes for a splat then, in tenths. A browser is a moment behind, so the top is given to them for a
 * little longer.
 */
const strength = (clock: number) => {
  const p = clock / ROUND - Math.floor(clock / ROUND);
  return p > 0.55 && p < 0.9 ? 10 : Math.min(9, 1 + Math.floor(9 * lightAt(clock)));
};
export const striker: Kind = {
  name: 'high striker',
  big: true,
  where: [{ n: 1, at: ['Boardwalk Park'], room: 1.25, tall: 8 }],
  holds: [[0, 0.42, 0.72, 0.85, 0.6, 0.85]],
  solid: [[0, -0.35, 0.5, 8]],
  rest: 2.2,
  size: 1.4,
  tall: 8.4,
  shade: 2.4,
  seen: 170,
  clean: true,
  does(t, _, __, w) {
    t.n++;
    t.on = strength(w.host.ticks * TICK);
    if (t.on === 10)
      w.later(0.6, () => {
        w.pay(t, ...(t.gave < 2 ? [w.pick(GOOD), 'paint' as const] : [w.pick(SMALL)]));
        t.gave = 2;
      });
    else if (!t.gave) {
      t.gave = 1;
      w.later(1, () => w.pay(t, 'paint'));
    }
  },
  look(r, s) {
    const up =
      s.age < 2.4 ? (s.on / 10) * (s.age < 0.5 ? 1 - (1 - s.age / 0.5) ** 2 : 1 - ((s.age - 0.5) / 1.4) ** 2) : 0;
    const h = Math.max(0, up);
    const rang = s.on === 10 && s.age > 0.45 && s.age < 4;
    r.up(1.5, 0.2, 2.3, WOOD, 0, 0, 0.15).up(1.56, 0.08, 2.36, YELLOW, 0, 0.14, 0.15);
    r.up(0.86, TALL + 0.9, 0.2, RED, 0, 0.2, -0.45)
      .up(0.62, TALL + 0.5, 0.06, CREAM, 0, 0.5, -0.33)
      .up(0.1, TALL, 0.06, INK, 0, 0.6, -0.29);
    for (const x of both)
      r.push()
        .move(x * 0.42, 0.2, -0.7)
        .rx(-0.12)
        .up(0.12, 3.4, 0.12, '#a83226')
        .pop();
    // What it calls you on the way up.
    const names = ['MOUSE', 'DUCK', 'BEAR', 'MOOSE', 'HERO'];
    names.forEach((n, i) => {
      const y = 0.7 + ((i + 0.6) * TALL) / 5;
      r.box(0.8, 0.02, 0.03, INK, 0, y - TALL / 10 - 0.08, -0.29);
      word(r, n, 0, y, -0.28, n.length > 4 ? 0.026 : 0.032, [BLUE, GREEN, ORANGE, PURPLE, RED][i]);
    });
    // The light going up and down either side, that says when.
    const at = lightAt(s.clock);
    for (let i = 0; i < 12; i++) {
      const y = 0.75 + (i * (TALL - 0.1)) / 11;
      const on = rang ? Math.floor(s.age * 14 + i) & 1 : at * 11 >= i - 0.5;
      s.lit(!!on);
      for (const x of both)
        r.box(0.11, 0.11, 0.08, on ? (i > 9 ? '#ff5a4a' : '#fff0a0') : '#8a5a3a', x * 0.37, y, -0.31);
    }
    s.lit(false);
    r.box(0.34, 0.16, 0.12, INK, 0, 0.72 + h * (TALL - 0.35), -0.24).box(
      0.36,
      0.05,
      0.13,
      GOLD,
      0,
      0.72 + h * (TALL - 0.35),
      -0.24,
    );
    r.push()
      .move(0, TALL + 1.1, -0.35)
      .rz(rang ? (Math.sin(s.age * 40) * 0.2) / (1 + s.age * 2) : 0);
    disc(r, 0.42, 0.16, GOLD);
    disc(r, 0.27, 0.2, BRASS);
    disc(r, 0.1, 0.24, INK);
    r.pop();
    for (let i = 0; i < 5; i++)
      r.push()
        .move(0, TALL + 1.1, -0.5)
        .rz((i * TAU) / 5)
        .box(0.22, 1.5, 0.04, i & 1 ? YELLOW : ORANGE)
        .pop();
    // The pad to splat, with a target on it.
    const down = s.age < 0.3 ? 0.1 * (1 - s.age / 0.3) : 0;
    r.push().move(0, 0.24, 0.72);
    drum(r, 0.5, 0.16, INK);
    drum(r, 0.44, 0.24, STEEL, -down);
    drum(r, 0.4, 0.05, WHITE, 0.24 - down);
    drum(r, 0.28, 0.06, RED, 0.24 - down);
    drum(r, 0.12, 0.07, WHITE, 0.24 - down);
    r.pop();
    r.push()
      .move(0.95, 0.2, 0.5)
      .rz(-0.5)
      .up(0.07, 1.1, 0.07, BOARD)
      .box(0.5, 0.26, 0.26, WOOD, 0, 1.1, 0)
      .box(0.06, 0.28, 0.28, IRON, -0.17, 1.1, 0)
      .box(0.06, 0.28, 0.28, IRON, 0.17, 1.1, 0)
      .pop();
  },
  hear(s, fx) {
    fx.play(
      S.after(
        [0, S.thud],
        [0.02, S.whoosh],
        ...(s.on === 10
          ? ([
              [0.5, S.bell(6)],
              [0.55, S.fanfare(true)],
            ] as const)
          : ([[1.9, S.tin], ...(s.on < 5 ? ([[0.8, S.sorry]] as const) : [])] as const)),
      ),
      s.on === 10 ? 1.7 : 1,
      s.on === 10 ? 200 : 70,
    );
    if (s.on === 10) {
      for (let i = 0; i < 4; i++) fx.burst(0, TALL + 1, 0, PARTY[i], 10, 2);
    }
  },
};

// ---- Fireworks over the whole island
const FUSE = 2.4;
const ROCKETS = 34;
const EVERY = 0.62;
const SHOW = FUSE + ROCKETS * EVERY + 4;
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
    const lit = s.age < FUSE;
    const gone = s.n ? (s.age < SHOW ? s.age : SHOW) : 0;
    r.up(1.8, 0.75, 1.2, BOARD, 0, 0.08, 0).up(1.9, 0.1, 1.3, WOOD).up(1.86, 0.08, 1.26, WOOD, 0, 0.8, 0);
    for (const x of both) {
      for (const z of both) r.up(0.12, 0.9, 0.12, WOOD, x * 0.9, 0, z * 0.6);
    }
    r.box(0.9, 0.3, 0.03, RED, 0, 0.46, 0.62);
    word(r, 'BANG!', 0, 0.46, 0.64, 0.035, WHITE);
    // Rockets stood in the box, fewer as they go up.
    for (let i = 0; i < 9; i++) {
      if (gone < FUSE + i * EVERY * 4) {
        const x = ((i % 3) - 1) * 0.5;
        const z = (Math.floor(i / 3) - 1) * 0.36;
        const c = PARTY[i % 8];
        const h = 0.55 + ((i * 5) % 3) * 0.14;
        r.push()
          .move(x, 0.86, z)
          .rz((hash(i, 9) - 0.5) * 0.14)
          .up(0.03, h, 0.03, CREAM, 0.08, 0, 0)
          .up(0.17, 0.42, 0.17, c, 0, h - 0.22, 0)
          .up(0.18, 0.08, 0.18, WHITE, 0, h - 0.08, 0)
          .up(0.13, 0.08, 0.13, YELLOW, 0, h + 0.2, 0)
          .up(0.07, 0.08, 0.07, YELLOW, 0, h + 0.28, 0)
          .pop();
      }
    }
    // The fuse box on its post, its door on one hinge, with a flame painted on it.
    r.up(0.12, 0.75, 0.12, IRON, 1.15, 0, 0.3)
      .up(0.52, 0.62, 0.24, RED, 1.15, 0.62, 0.3)
      .up(0.58, 0.05, 0.32, INK, 1.15, 1.24, 0.3);
    r.push()
      .move(0.9, 0.93, 0.43)
      .ry(s.n ? -2 : -0.15)
      .box(0.48, 0.52, 0.03, '#d8372a', 0.24, 0, 0)
      .box(0.16, 0.2, 0.02, YELLOW, 0.24, -0.02, 0.025)
      .box(0.1, 0.12, 0.02, ORANGE, 0.24, -0.05, 0.035)
      .box(0.08, 0.1, 0.02, YELLOW, 0.27, 0.11, 0.025)
      .pop();
    r.push()
      .move(1.1, 0.12, 0.62)
      .ry(0.5)
      .box(0.05, 0.05, 0.6, s.n ? INK : CREAM, -0.08, 0, 0)
      .pop()
      .box(0.6, 0.05, 0.05, s.n ? INK : CREAM, 0.7, 0.12, 0.78);
    if (lit) {
      s.lit(true);
      const k = s.age / FUSE;
      const x = 1.15 - k * 1.3;
      const y = k < 0.3 ? 0.7 - k * 2 : 0.14 + Math.max(0, k - 0.7) * 2.4;
      for (let i = 0; i < 9; i++) {
        const f = hash(i, Math.floor(s.age * 24));
        const a = f * TAU;
        const q = 0.05 + hash(i, 3) * 0.05;
        r.box(
          q,
          q,
          q,
          i % 3 ? '#ffe36a' : WHITE,
          x + Math.cos(a) * 0.2 * f,
          y + hash(i, Math.floor(s.age * 20)) * 0.3,
          0.74 + Math.sin(a) * 0.2,
        );
      }
      s.lit(false);
    }
  },
  hear(_, fx) {
    fx.play(S.after([0, S.clunk], [0.1, S.fizz(FUSE)]), 1.2, 90);
  },
  runs(s, fx, dt) {
    for (let i = 0; i < ROCKETS; i++) {
      const q = rocket(i, s.i);
      const t = s.age - q.at;
      if (during(t, 0, dt)) {
        if (i % 4 === 0) fx.play(S.whoosh, 1, 120);
      } else if (during(t, q.climb, q.climb + dt)) fx.from(q.x, q.up, q.z, S.bang(q.size * 0.7), 1.5, 700);
    }
  },
  sky: {
    long: SHOW,
    look(r, s) {
      for (let i = 0; i < ROCKETS; i++) {
        const q = rocket(i, s.i);
        const t = s.age - q.at;
        if (t < 0 || t > q.climb + 2.6) continue;
        const c = i % 3 ? PARTY[(i * 5 + s.i) % 8] : s.c;
        const c2 = PARTY[(i * 3 + 2) % 8];
        if (t < q.climb) {
          const k = t / q.climb;
          const y = q.up * (1 - (1 - k) ** 2);
          for (let j = 0; j < 6; j++)
            r.box(
              1.1 - j * 0.16,
              2.2,
              1.1 - j * 0.16,
              j ? (j & 1 ? ORANGE : YELLOW) : '#fff2b0',
              q.x + Math.sin(t * 9 + i) * 0.4,
              y - j * 2.3,
              q.z,
            );
          continue;
        }
        const a = t - q.climb;
        const open = 1 - Math.exp(-a * 3.2);
        const fade = 1 - ease(a, 1.5, 1.1);
        const n = 60;
        const big = 21 * q.size;
        if (a < 0.16) {
          const z = 9 * q.size * (1 - a / 0.2);
          r.push().move(q.x, q.up, q.z).ry(i).box(z, z, z, '#ffffff').rx(0.8).rz(0.8).box(z, z, z, '#fff6c8').pop();
        }
        for (let j = 0; j < n; j++) {
          // Evenly over a ball, or a ring, a palm or a burst within a burst.
          const v = 1 - (2 * (j + 0.5)) / n;
          const h = Math.sqrt(1 - v * v);
          const th = j * 2.39996;
          const ring = q.how === 1;
          const inner = q.how === 2 && j % 3 === 0 ? 0.45 : 1;
          const x = (ring ? Math.cos((j / n) * TAU) : Math.cos(th) * h) * inner;
          const y = (ring ? Math.sin((j / n) * TAU) * 0.35 : q.how === 3 ? Math.abs(v) * 0.9 : v) * inner;
          const z = (ring ? Math.sin((j / n) * TAU) : Math.sin(th) * h) * inner;
          const d = big * open;
          const drop = a * a * (q.how === 3 ? 3.4 : 1.7);
          const z2 =
            (2.3 - 0.8 * open) *
            fade *
            (0.6 + q.size * 0.5) *
            (q.how === 3 && a > 0.8 && hash(j, Math.floor(a * 12)) < 0.4 ? 0.3 : 1);
          r.box(z2, z2 * 1.5, z2, a < 0.12 ? WHITE : inner < 1 ? c2 : c, q.x + x * d, q.up + y * d - drop, q.z + z * d);
        }
      }
    },
  },
};

// ---- The dish on the radio mast
const SWEEP = 8;
const WARMS = 50;
const PANELS = 10;
const PLATE = ['#aab4c0', '#c3ccd6', '#dbe2ea', '#f2f5f8', RED] as const;
/**
 * Its rings of panels from the middle out: how far out each is and how far forward, how long and how steep it is, and
 * how wide so that they meet.
 */
const BOWL = [0.1, 0.52, 0.92, 1.28, 1.52, 1.6].flatMap((q, i, l) => {
  if (!i) return [];
  const p = l[i - 1];
  const deep = (n: number) => 0.24 * n * n;
  const dz = deep(q) - deep(p);
  return [
    [
      (p + q) / 2,
      (deep(p) + deep(q)) / 2,
      Math.hypot(q - p, dz) + 0.02,
      Math.atan(dz / (q - p)),
      2.06 * q * Math.tan(Math.PI / PANELS),
    ] as const,
  ];
});
export const dish: Kind = {
  name: 'dish',
  big: true,
  where: [{ n: 9, on: 'radio-mast', off: [-1.95, 22.4, 1], room: 0, tall: 0 }],
  holds: [[-1.6, 0.6, 0, 3, 3, 3]],
  rest: WARMS,
  size: 3.2,
  shade: 0,
  seen: 260,
  clean: true,
  does(t, by, _, w) {
    t.n++;
    w.reveal(by, SWEEP);
  },
  look(r, s) {
    const on = s.age < SWEEP;
    const ready = s.age > WARMS || !s.n;
    const turn = on ? s.age * 1.6 : Math.sin(s.now * 0.15) * 0.5;
    r.box(1.7, 0.14, 0.14, IRON, -0.8, 0, 0).up(0.14, 0.5, 0.14, IRON, -1.6, 0, 0);
    r.push()
      .move(-1.6, 0.55, 0)
      .ry(-Math.PI / 2 + turn)
      .rx(-0.4);
    drum(r, 0.2, 0.3, IRON, -0.32);
    BOWL.forEach(([q, z, long, tilt, wide], k) => {
      for (let i = 0; i < PANELS; i++)
        r.push()
          .rz((i * TAU) / PANELS)
          .move(0, q, z)
          .rx(tilt)
          .box(wide, long, 0.05, PLATE[k])
          .pop();
    });
    for (let i = 0; i < 3; i++)
      r.push()
        .rz((i * TAU) / 3)
        .move(0, 0.67, 0.8)
        .rx(0.97)
        .box(0.05, 0.05, 1.42, IRON)
        .pop();
    r.box(0.26, 0.26, 0.3, RED, 0, 0, 1.22);
    s.lit(on || ready).box(0.14, 0.14, 0.1, on ? WHITE : ready ? '#5aff7a' : '#6b3030', 0, 0, 1.4);
    s.lit(false).pop();
    // A light at its elbow, green when it is ready to be set going again.
    s.lit(on || ready).box(
      0.3,
      0.3,
      0.3,
      on ? (Math.floor(s.age * 4) & 1 ? '#fff' : '#ff4a3c') : ready ? '#5aff7a' : '#5b3030',
      -0.35,
      0.2,
      0,
    );
    s.lit(false);
  },
  hear(_, fx) {
    fx.play(S.after([0, S.clunk], [0.25, S.ping], [3.9, S.ping]), 1.5, 240);
  },
  sky: {
    long: SWEEP,
    look(r, s) {
      for (let i = 0; i < 3; i++) {
        const f = (s.age / 2.4 + i / 3) % 1;
        const q = 2 + f * 60;
        const z = 0.5 * (1 - f);
        for (let j = 0; j < 30; j++) {
          const a = (j * TAU) / 30;
          r.push()
            .move(Math.cos(a) * q, f * 3, Math.sin(a) * q)
            .ry(-a)
            .box(z * 0.6, z * 0.6, q * 0.13, s.c)
            .pop();
        }
      }
    },
  },
};

// ---- The lighthouse lens
const BEAM = 16;
const TURNS = 0.42;
const FAR = 230;
/** Which way the beam points then, as a yaw. There are two, back to back. */
const beamAt = (age: number) => age * TURNS * TAU * 0.5;
export const lens: Kind = {
  name: 'lighthouse lens',
  big: true,
  where: [{ n: 9, on: 'lighthouse', off: [0, 13.1, 0], room: 0, tall: 0 }],
  holds: [[0, 0, 0, 2.3, 1.7, 2.3]],
  rest: BEAM + 20,
  size: 2.4,
  shade: 0,
  seen: 420,
  clean: true,
  does(t) {
    t.n++;
  },
  /** Whoever it passes over shows on the map of whoever lit it. */
  turn(t, w) {
    const age = (w.host.ticks - t.t) * TICK;
    const by = t.n && age < BEAM ? w.host.find(t.by) : undefined;
    if (!by) return;
    const a = t.yaw + beamAt(age);
    for (const p of w.host.players) {
      const dx = p.body.x - t.x;
      const dz = p.body.z - t.z;
      const d = Math.hypot(dx, dz);
      if (p === by || !p.alive || d > FAR) continue;
      const off = Math.abs(dx * Math.cos(a) - dz * Math.sin(a));
      if (off < 4 + d * 0.09) w.spot(by, p, 4);
    }
  },
  look(r, s) {
    const on = s.age < BEAM;
    const a = on ? beamAt(s.age) : s.now * 0.3;
    r.push().ry(a);
    for (const x of both) {
      s.lit(on);
      disc(r, 0.62, 0.1, on ? '#fffbe0' : '#ffe9a0', 0, 0, x * 1.06);
      disc(r, 0.4, 0.14, on ? WHITE : '#fff4c8', 0, 0, x * 1.08);
      s.lit(false);
      for (let i = 0; i < 8; i++)
        r.push()
          .move(0, 0, x * 1.08)
          .rz((i * TAU) / 8)
          .box(0.5, 0.07, 0.12, BRASS, 0, 0.66, 0)
          .pop();
    }
    r.pop();
  },
  hear(_, fx) {
    fx.play(S.after([0, S.clunk], [0.3, S.foghorn], [6, S.foghorn]), 1.7, 420);
  },
  sky: {
    long: BEAM,
    look(_, s) {
      const k = Math.min(1, s.age * 2, BEAM - s.age);
      const a = beamAt(s.age);
      const m = s.mist();
      for (const x of both) {
        for (const [wide, long] of [
          [0.9, 60],
          [1.7, 130],
          [2.8, 210],
        ])
          m.push()
            .ry(a + (x > 0 ? 0 : Math.PI))
            .move(0, 0, 1)
            .rx(0.05)
            .box(wide * k, wide * k, long, '#fff6c8', 0, 0, long / 2)
            .pop();
      }
    },
  },
};

// ---- The water tower
const BURSTS = 4;
const REFILL = 75;
const POURS = 4;
const LEGS = 2.3;
/** How high up its tank is. The toy itself is on the ground, where the water ends up and whoever is under it stands. */
const tankAt = (is: number) => is / 10 || LEGS;
export const tower: Kind = {
  name: 'water tower',
  big: true,
  where: [{ n: 9, on: 'water-tower', legs: LEGS, room: 0, tall: 0 }],
  holds: t => (t.n >= BURSTS ? [] : [[0, tankAt(t.is) + 1.5, 0, 3.2, 3, 3.2]]),
  rest: 0.35,
  size: 3,
  tall: 10,
  shade: 0,
  seen: 140,
  clean: true,
  does(t, _, __, w) {
    if (++t.n < BURSTS) return;
    t.mind[0] = w.host.ticks + REFILL / TICK;
    w.later(0.7, () => knock(t, w, 0, 0, 4.6));
    w.later(1.6, () => {
      if (!t.gave++) w.pay(t, w.pick(['fins', 'scuba', 'boots', 'smock'] as const), 'paint');
    });
  },
  turn(t, w) {
    if (t.n >= BURSTS && w.host.ticks > t.mind[0]) {
      t.n = 0;
      w.tell(t);
    }
  },
  look(r, s) {
    const h = tankAt(s.is);
    const dry = s.n >= BURSTS;
    const left = dry ? 1 - ease(s.age, 2.4, 0.3) : 1 - s.n * 0.05;
    r.push().move(0, h, 0);
    // A target on each side, and a gauge up two of them. There is a ladder up the middle of one.
    for (let i = 0; i < 4; i++) {
      r.push().ry((i * TAU) / 4);
      r.push().move(-0.58, 1.5, 1.53);
      disc(r, 0.36, 0.05, WHITE);
      disc(r, 0.24, 0.07, '#4fc3f0');
      disc(r, 0.1, 0.09, WHITE);
      r.pop();
      if (i % 2 === 0) {
        r.box(0.26, 2.3, 0.06, INK, 0.6, 1.5, 1.53).box(
          0.15,
          2.1 * left,
          0.08,
          '#4fc3f0',
          0.6,
          0.45 + 1.05 * left,
          1.54,
        );
        for (let k = 0; k < 5; k++) r.box(0.32, 0.03, 0.08, WHITE, 0.6, 0.5 + k * 0.5, 1.54);
      }
      r.pop();
    }
    s.lit(true);
    // A leak for each splat, and then the bottom drops out of it.
    const leaks = dry ? (s.age < 0.7 ? 3 : 0) : s.n;
    for (let i = 0; i < leaks; i++) {
      const a = i * 2.1 + 0.6;
      for (let j = 0; j < 12; j++) {
        const f = (j / 12 + s.now * 1.5) % 1;
        const d = 1.6 + f * 1.3;
        const q = 0.13 + f * 0.05;
        r.box(q, q * 1.5, q, j % 3 ? '#a8e6f8' : WHITE, Math.sin(a) * d, 1.1 - f * f * (1.1 + h), Math.cos(a) * d);
      }
    }
    if (dry && during(s.age, 0.35, POURS + 0.6)) {
      const k = Math.min(1, (s.age - 0.35) * 4) * (1 - ease(s.age, 1.2, POURS - 0.6));
      for (let i = 0; i < 40; i++) {
        const f = (hash(i) + s.age * 1.7) % 1;
        const a = i * 2.4;
        const d = hash(i, 1) * 1.1 + f * f * 0.5;
        const q = (0.35 + hash(i, 2) * 0.4) * k;
        r.box(q, q * 2.2, q, i % 4 ? '#8fdcf6' : WHITE, Math.cos(a) * d, -f * f * h, Math.sin(a) * d);
      }
      for (let i = 0; i < 34; i++) {
        const f = (hash(i, 5) + s.age * 1.1) % 1;
        const a = i * 2.4 + 0.3;
        const d = 1 + f * 4;
        const q = 0.34 * (1 - f * 0.6) * k;
        r.box(
          q,
          q,
          q,
          i % 3 ? '#a8e6f8' : WHITE,
          Math.cos(a) * d,
          0.05 - h + Math.sin(f * Math.PI) * 1.1,
          Math.sin(a) * d,
        );
      }
    }
    s.lit(false);
    if (dry && s.age > 0.6 && s.age < 26) {
      const q = 4.6 * Math.min(1, s.age - 0.6) * (1 - ease(s.age, 14, 11));
      for (let i = 0; i < 9; i++) {
        const a = (i * TAU) / 8;
        const d = i === 8 ? 0 : q * 0.6;
        r.box(q * 0.8, 0.014, q * 0.8, '#7fcde6', Math.cos(a) * d, 0.02 - h + i * 0.001, Math.sin(a) * d);
      }
    }
    const flap = dry ? Math.min(1.7, spring(s.age, 1.6, 2, 0.3) * 1.5) * (1 - ease(s.age, 2, REFILL - 3)) : 0;
    r.push().move(-0.7, -0.14, 0).rz(-flap).box(1.4, 0.08, 1.4, IRON, 0.7, 0, 0).pop().pop();
  },
  hear(s, fx) {
    if (s.n >= BURSTS) fx.play(S.after([0, S.creak], [0.35, S.deluge]), 1.7, 160);
    else fx.play(S.after([0, S.tin], [0.05, S.gush(1.2, 0.5)]), 1, 70);
  },
  runs(s, fx) {
    if (s.n >= BURSTS && during(s.age, 0.8, POURS))
      fx.wet((hash(Math.floor(s.age * 30)) - 0.5) * 4, 0.05, (hash(Math.floor(s.age * 30), 1) - 0.5) * 4, 0.8);
  },
};

// ---- The rockfall
const SHELF = 4;
const ROCKS = [
  [-0.75, 0.1, 0.55],
  [0.1, 0.15, 0.7],
  [0.85, 0, 0.5],
  [-0.35, -0.1, 0.42],
  [0.5, 0.2, 0.38],
] as const;
const LANDS = 1.15;
export const rockfall: Kind = {
  name: 'rockfall',
  big: true,
  where: [
    { n: 2, at: ['Red Canyon'], by: 'cliff', room: 1.35, tall: 5.6 },
    { n: 1, at: ['Thunder Peaks', 'Dry Gulch', 'Granite Valley'], by: 'cliff', room: 1.35, tall: 5.6 },
  ],
  holds: t =>
    t.n
      ? []
      : [
          [0, SHELF + 0.6, -0.55, 2.6, 1.6, 1.5],
          [0, SHELF - 1.1, 0.1, 0.7, 1.7, 0.7],
        ],
  solid: t =>
    t.n
      ? [
          [-0.6, 0.6, 0.75, 1],
          [0.7, 0.9, 0.7, 0.9],
        ]
      : [],
  rest: 2,
  size: 2.6,
  tall: 6,
  shade: 0,
  seen: 110,
  clean: true,
  does(t, _, __, w) {
    t.n = 1;
    w.later(LANDS, () => {
      knock(t, w, 0, 0.9, 3);
      w.pay(t, w.pick(GOOD), w.pick(SMALL));
    });
  },
  look(r, s) {
    const down = !!s.n;
    const a = s.age;
    // The shelf, on two brackets and one prop with a red target on it.
    const drop = down ? Math.min(1.45, spring(a, 1.3, 2.2) * 1.45) : 0;
    r.push().move(0, SHELF, -1.3).rx(drop);
    for (let i = 0; i < 5; i++) r.box(0.54, 0.1, 1.5, i & 1 ? WOOD : BOARD, (i - 2) * 0.56, 0, 0.75);
    r.box(2.8, 0.16, 0.12, DARK, 0, -0.02, 1.48).pop();
    r.box(2.9, 0.2, 0.14, DARK, 0, SHELF - 0.1, -1.3);
    if (!down || a < 1.6) {
      r.push()
        .move(0, SHELF - 1.9 - (down ? a * a * 5 : 0), -1.2 + (down ? a * 2.6 : 0))
        .rx(down ? a * 7 : 0.62)
        .up(0.16, 2.3, 0.16, WOOD)
        .push()
        .move(0, 1.15, 0.12);
      disc(r, 0.36, 0.06, WHITE);
      disc(r, 0.26, 0.08, RED);
      disc(r, 0.15, 0.1, WHITE);
      disc(r, 0.07, 0.12, RED);
      r.pop().pop();
    }
    r.push()
      .move(-1.75, SHELF - 2.6, -1.22)
      .rz(0.785)
      .box(0.66, 0.66, 0.04, INK)
      .box(0.6, 0.6, 0.05, YELLOW)
      .pop();
    for (const [x, y, q] of [
      [-1.85, -0.12, 0.2],
      [-1.66, -0.02, 0.16],
      [-1.72, 0.18, 0.12],
    ])
      r.box(q, q, 0.03, INK, x, SHELF - 2.6 + y, -1.18);
    ROCKS.forEach(([x, z, q], i) => {
      // Off the shelf, a bounce, and then they lie where they stopped.
      let y = SHELF + 0.08 + q * 0.75 + (i > 2 ? 0.75 : 0);
      let X = x;
      let Z = -0.62 + z;
      let turn = i;
      if (down) {
        const t = Math.max(0, a - 0.1 - i * 0.07);
        const g = q * 0.6;
        const fall = Math.sqrt((2 * (y - g)) / 14);
        const far = [1.3, 1.6, 1.5, 2.6, 3][i];
        if (t < fall) {
          y -= 7 * t * t;
          Z += (t / fall) * far * 0.6;
          turn += t * 5;
        } else {
          const b = hop(t - fall, 0.7, 2, 0.35);
          const k = Math.min(1, (t - fall) / 1.1);
          y = g + (b ?? 0);
          Z += far * (0.6 + 0.4 * k);
          X += (hash(i) - 0.5) * 0.9 * k;
          turn += fall * 5 + k * 2.4;
        }
      }
      r.push()
        .move(X, y, Z)
        .ry(i * 1.3)
        .rx(turn * 0.7)
        .rz(i * 0.4);
      ball(r, q * 0.95, i & 1 ? '#b85732' : '#c8663c');
      r.box(q * 1.1, q * 0.5, q * 1.1, '#a34a2a', 0.05, -q * 0.3, 0).pop();
    });
    if (down) {
      for (let i = 0; i < 12; i++) {
        const q = 0.1 + hash(i, 3) * 0.16;
        if (a > LANDS || a > 1e4)
          r.box(q, q, q, i & 1 ? '#c8663c' : '#a34a2a', (hash(i) - 0.5) * 4, q / 2, 0.2 + hash(i, 1) * 3.2);
        if (during(a, LANDS - 0.1, LANDS + 1.6)) {
          const t = a - LANDS + 0.1;
          const z = (0.3 + t * 0.5) * (1 - t / 1.7);
          r.box(
            z,
            z,
            z,
            '#e0a47c',
            (hash(i, 4) - 0.5) * (2.5 + t * 3),
            0.3 + t * hash(i, 5) * 1.6,
            0.6 + (hash(i, 6) - 0.3) * (1.5 + t * 2),
          );
        }
      }
    }
  },
  hear(_, fx) {
    fx.play(
      S.after([0, S.wood], [0.05, S.creak], [0.5, S.rumble(2)], [LANDS - 0.1, S.crash], [LANDS + 0.35, S.stone]),
      1.7,
      190,
    );
    fx.burst(0, SHELF, 0, '#c8663c', 14, 1.6);
  },
};

// ---- Skittles
const PINS = [
  [0, 1],
  [-0.45, 0.35],
  [0.45, 0.35],
  [-0.9, -0.3],
  [0, -0.3],
  [0.9, -0.3],
] as const;
const DOWN = 2 ** PINS.length - 1;
const STAND = 7;
/** Six great pins. All of them in one go takes something that goes off among them, or a very quick hand. */
export const skittles: Kind = {
  name: 'skittles',
  big: true,
  where: [
    { n: 2, at: ['Boardwalk Park', 'Dry Gulch', 'Stilt Town', 'Granite Valley', 'Maple Mill'], room: 1.6, tall: 1.6 },
  ],
  holds: t => PINS.map(([x, z], i): Hold => ((t.n >> i) & 1 ? GONE : [x, 0.62, z, 0.4, 1.24, 0.4])),
  rest: 0,
  size: 1.9,
  shade: 0,
  seen: 80,
  clean: true,
  does(t, _, on, w) {
    if (!t.n) t.mind[0] = w.host.ticks + STAND / TICK;
    t.n |= 1 << on;
    if (t.n === DOWN && w.host.ticks - (t.mind[0] - STAND / TICK) < 3.5 / TICK) {
      t.on = 20;
      w.pay(t, ...(t.gave++ ? [w.pick(SMALL)] : [w.pick(GOOD), 'grenades' as const]));
    }
  },
  /** Everything a blast reaches goes over at once. */
  booms(t, by, at, reach, w) {
    let any = false;
    PINS.forEach(([x, z], i) => {
      const p = out(t, x, 0.6, z);
      if (!((t.n >> i) & 1) && Math.hypot(p.x - at[0], p.z - at[2]) < reach) {
        any = true;
        w.splat(by, t, i);
      }
    });
    return any;
  },
  turn(t, w) {
    if (t.n && w.host.ticks > t.mind[0]) {
      t.n = 0;
      t.on = 21;
      t.t = w.host.ticks;
      w.tell(t);
    }
  },
  look(r, s) {
    r.up(2.9, 0.05, 2.5, BOARD, 0, 0, 0.2);
    for (let i = 0; i < 6; i++) r.up(0.03, 0.055, 2.5, WOOD, (i - 2.5) * 0.48, 0, 0.2);
    for (const x of both) r.up(0.12, 0.14, 2.5, RED, x * 1.45, 0, 0.2);
    PINS.forEach(([x, z], i) => {
      const down = (s.n >> i) & 1;
      const a = s.since(i);
      const fell = down ? Math.min(1, a * 3.4) ** 2 : 0;
      const back = s.on === 21 ? 1 - ease(s.age, 0.5, i * 0.06) : 0;
      const h = s.on === 21 && back > 0 ? back * 1.6 : 0;
      const turn = (hash(i, 2) - 0.5) * 1.6;
      r.push()
        .move(x, 0.05 + (down ? Math.sin(Math.min(1, a * 1.4) * Math.PI) * 0.25 : h), z)
        .ry(turn)
        .rx(-fell * 1.5);
      drum(r, 0.13, 0.12, WHITE);
      drum(r, 0.19, 0.4, WHITE, 0.12);
      drum(r, 0.15, 0.14, WHITE, 0.52);
      drum(r, 0.1, 0.2, WHITE, 0.66);
      drum(r, 0.105, 0.06, RED, 0.7);
      drum(r, 0.105, 0.05, RED, 0.8);
      drum(r, 0.14, 0.26, WHITE, 0.86);
      drum(r, 0.09, 0.07, WHITE, 1.12);
      for (const e of both) r.box(0.035, 0.05, 0.02, INK, e * 0.05, 1.02, 0.13);
      r.box(0.07, 0.02, 0.02, INK, 0, 0.94, 0.13).pop();
    });
  },
  hear(s, fx) {
    if (s.on === 20) {
      fx.play(S.after([0, S.crash], [0.35, S.fanfare(true)]), 1.5, 140);
      for (let i = 0; i < 6; i++) fx.burst(0, 0.8, 0, PARTY[i], 9, 1.8);
    } else if (s.on === 21) fx.play(S.winding(0.5), 0.6, 40);
    else fx.play(S.after([0, S.wood], [0.22, S.wood], [0.3, S.tick]), 0.9, 60);
  },
};
