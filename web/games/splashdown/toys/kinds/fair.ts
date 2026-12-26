// Toys that belong at a fair, by a road or out at sea: what pops, bursts, blows up and turns over.
import { letters } from '../../../../engine/pieces/parts.ts';
import type { Rig } from '../../../../kit/three/rig.ts';
import * as S from '../sounds.ts';
import { GONE, type Kind } from '../toy.ts';
import {
  BLUE,
  BRASS,
  CREAM,
  DARK,
  GLASS,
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
  STONE,
  TAU,
  TEAL,
  WET,
  WHITE,
  WOOD,
  YELLOW,
  ball,
  both,
  disc,
  drum,
  ease,
  hash,
  hop,
  spring,
  sway,
  word,
} from '../craft.ts';

const BUNCH = [
  [0, 2.5, 0],
  [-0.42, 2.2, 0.16],
  [0.44, 2.28, 0.1],
  [-0.2, 2.05, -0.38],
  [0.26, 1.95, 0.42],
  [0.1, 2.12, -0.5],
] as const;
const ALL = 2 ** BUNCH.length - 1;
/** Tied to a bucket of sand. Each that is popped is a bit of its count. */
export const balloons: Kind = {
  name: 'balloons',
  where: [
    {
      n: 6,
      at: [
        'Boardwalk Park',
        'Stilt Town',
        'Granite Valley',
        'Dry Gulch',
        'Lighthouse Point',
        'Mirror Lake',
        'Sea Fort',
        'Maple Mill',
      ],
      room: 0.6,
      tall: 2.9,
      ways: 8,
    },
  ],
  holds: t => BUNCH.map(([x, y, z], i) => ((t.n >> i) & 1 ? GONE : [x, y, z, 0.44, 0.54, 0.44])),
  rest: 0,
  size: 0.9,
  shade: 0.5,
  seen: 85,
  clean: true,
  does(t, _, on, w) {
    t.n |= 1 << on;
    if (t.n === ALL) w.pay(t, w.pick(['paint', 'grenades', 'paint', 'smock'] as const));
  },
  look(r, s) {
    drum(r, 0.18, 0.24, RED);
    drum(r, 0.2, 0.05, WHITE, 0.2);
    drum(r, 0.15, 0.03, '#e6cb8e', 0.23);
    BUNCH.forEach(([x, y, z], i) => {
      if ((s.n >> i) & 1) return;
      const jog = sway(Math.min(s.age, 9) - 0.02 * i, 1.4, 1.2) * 0.2;
      const sx = Math.sin(s.now * 0.8 + i) * 0.05 + jog;
      const sz = Math.cos(s.now * 0.65 + i * 2) * 0.05;
      const X = x + sx;
      const Y = y + Math.sin(s.now * 1.3 + i) * 0.03;
      const Z = z + sz;
      const c = PARTY[(i + s.is) % 8];
      const l = Math.hypot(X, Y - 0.55, Z);
      r.push()
        .move(X / 2, (Y - 0.3 + 0.25) / 2, Z / 2)
        .ry(Math.atan2(X, Z))
        .rx(Math.atan2(Math.hypot(X, Z), Y - 0.55))
        .box(0.012, l, 0.012, WHITE)
        .pop();
      r.push().move(X, Y, Z);
      r.box(0.36, 0.3, 0.24, c, 0, 0.03, 0)
        .box(0.24, 0.3, 0.36, c, 0, 0.03, 0)
        .box(0.24, 0.44, 0.24, c, 0, 0.03, 0)
        .box(0.14, 0.1, 0.14, c, 0, -0.22, 0)
        .box(0.07, 0.05, 0.07, c, 0, -0.29, 0)
        .box(0.06, 0.12, 0.02, WHITE, -0.11, 0.13, 0.13)
        .pop();
    });
  },
  hear(s, fx) {
    const [x, y, z] = BUNCH[s.on] ?? BUNCH[0];
    fx.play(s.n === ALL ? S.after([0, S.pop], [0.1, S.fanfare()]) : S.pop, 1.2, 60);
    fx.burst(x, y, z, PARTY[(s.on + s.is) % 8], 9, 1.6);
  },
};

/** Splats before it bursts. */
const TOUGH = 5;
/** How far from the branch its swing comes about. */
const swing = (r: Rig, rope: number, age: number, now: number, x: number) =>
  r
    .move(0, rope, 0)
    .rx(sway(age, 0.55, 0.4) * 0.9 + Math.sin(now * 0.9 + x) * 0.05)
    .rz(sway(age, 0.55, 0.4) * 0.3 + Math.sin(now * 0.7 + x) * 0.04)
    .move(0, -rope, 0);
export const pinata: Kind = {
  name: 'piñata',
  where: [
    { n: 4, at: ['Giant Grove', 'Fern Gorge', 'Maple Mill', 'Mirror Lake'], room: 0.5, tall: 2.6, hung: 1.9 },
    { n: 4, by: 'woods', room: 0.5, tall: 2.6, hung: 1.9 },
  ],
  holds: t => (t.n >= TOUGH ? [] : [[0, 0.1, 0, 0.75, 1.15, 1.15]]),
  rest: 0.12,
  size: 1,
  shade: 0,
  seen: 70,
  clean: true,
  does(t, _, __, w) {
    if (++t.n === TOUGH)
      w.pay(
        t,
        'paint',
        w.pick(['grenades', 'grenades', 'smock', 'boots'] as const),
        w.pick(['paint', 'wings', 'radar', 'hook'] as const),
      );
  },
  look(r, s) {
    const rope = s.is / 10;
    const sag = s.n / TOUGH;
    r.push();
    swing(r, rope, s.age, s.now, s.i);
    r.box(
      0.035,
      rope - (s.n >= TOUGH ? 0.6 : 0.35),
      0.035,
      '#d9c08a',
      0,
      (rope + 0.35 + (s.n >= TOUGH ? 0.6 : 0)) / 2,
      0,
    );
    if (s.n < TOUGH) {
      // A donkey in rows of torn paper, the worse for every splat.
      const row = (w: number, h: number, d: number, x: number, y: number, z: number, from = 0) => {
        const n = Math.max(2, Math.round(h / 0.09));
        for (let i = 0; i < n; i++)
          r.box(
            w + (i & 1) * 0.02,
            h / n + 0.006,
            d + (i & 1) * 0.02,
            PARTY[(i + from) % 5],
            x,
            y - h / 2 + ((i + 0.5) * h) / n,
            z,
          );
      };
      r.push()
        .ry(s.now * 0.25 + (s.age < 9 ? (1 - Math.exp(-s.age)) * 7 * (s.n & 1 ? 1 : -1) : 0))
        .rz(sag * 0.15);
      row(0.36, 0.4, 0.68, 0, 0.12, 0);
      for (const x of both) {
        for (const z of both) row(0.13, 0.32, 0.14, x * 0.11, -0.2, z * 0.24, 2);
      }
      r.push().move(0, 0.42, 0.34).rx(0.35);
      row(0.2, 0.4, 0.2, 0, 0.04, 0, 1);
      r.move(0, 0.24, 0.1);
      row(0.22, 0.24, 0.36, 0, 0, 0.04, 3);
      r.box(0.23, 0.12, 0.1, WHITE, 0, -0.05, 0.22);
      for (const x of both)
        r.box(0.03, 0.07, 0.06, INK, x * 0.12, 0.05, 0.08).up(0.07, 0.24, 0.05, PINK, x * 0.07, 0.1, -0.08);
      r.pop();
      r.push()
        .move(0, 0.24, -0.36)
        .rx(0.5)
        .box(0.07, 0.34, 0.06, PURPLE, 0, -0.12, 0)
        .box(0.12, 0.14, 0.08, YELLOW, 0, -0.3, 0)
        .pop();
      for (let i = 0; i < s.n; i++)
        r.push()
          .move((i & 1 ? 1 : -1) * 0.2, 0.05 + hash(i) * 0.2, (hash(i, 2) - 0.5) * 0.5)
          .rz(i)
          .box(0.05, 0.2, 0.12, CREAM)
          .pop();
      r.pop();
    }
    r.pop();
    if (s.n >= TOUGH && s.age < 14) {
      for (let i = 0; i < 34; i++) {
        // Sweets all over the ground.
        const a = hash(i, 1) * TAU;
        const v = 0.5 + hash(i, 2) * 1.7;
        const down = 0.55 + hash(i, 3) * 0.2;
        const t = Math.min(s.age, down);
        const y = s.age > down ? -1.88 : 0.2 + t * 1.2 - (1.2 * t * t) / down - 2.08 * (t / down) ** 2;
        const k = 1 - ease(s.age, 1, 12.5 + hash(i) * 0.4);
        r.push()
          .move(((Math.cos(a) * v * t) / down) * 0.9, y, ((Math.sin(a) * v * t) / down) * 0.9)
          .ry(i)
          .rx(s.age < down ? s.age * 12 : 0)
          .box(0.1 * k, 0.07 * k, 0.07 * k, PARTY[i % 8])
          .box(0.16 * k, 0.03 * k, 0.05 * k, WHITE)
          .pop();
      }
    }
  },
  hear(s, fx) {
    const end = s.n >= TOUGH;
    fx.play(
      end
        ? S.after([0, S.pop], [0.03, S.crash], [0.1, S.patter(22)], [0.35, S.fanfare(true)])
        : S.after([0, S.thud], [0, S.rustle]),
      end ? 1.3 : 0.9,
      end ? 100 : 50,
    );
    for (let i = 0; i < (end ? 8 : 2); i++) fx.burst(0, 0.1, 0, PARTY[(i + s.n) % 8], end ? 9 : 5, end ? 2.4 : 1.2);
  },
};

const FLOATS = [
  [RED, WHITE],
  [GREEN, WHITE],
  [YELLOW, INK],
] as const;
/** Out at sea, rocking, with a bell and a lamp on top. */
export const buoy: Kind = {
  name: 'buoy',
  where: [{ n: 9, by: 'sea', room: 1, tall: 3.4, ways: 3 }],
  holds: [[0, 1.4, 0, 1.5, 3.4, 1.5]],
  rest: 0.8,
  size: 1.6,
  shade: 0,
  seen: 170,
  gives: { odds: 0.35, of: ['fins', 'scuba', 'paint'] },
  look(r, s) {
    const [c, c2] = FLOATS[s.is % 3];
    const t = s.now + s.i * 1.7;
    const tip = sway(s.age, 0.7, 0.5) * 0.45;
    r.push()
      .move(0, Math.sin(t * 1.1) * 0.12, 0)
      .rx(Math.sin(t * 0.9) * 0.1 + tip)
      .rz(Math.cos(t * 0.75) * 0.1 + tip * 0.4);
    drum(r, 0.95, 0.42, c, -0.2);
    drum(r, 1.02, 0.12, INK, 0.05);
    drum(r, 0.75, 0.1, c2, 0.22);
    for (const x of both) {
      for (const z of both)
        r.push()
          .move(x * 0.42, 0.3, z * 0.42)
          .rz(x * 0.16)
          .rx(-z * 0.16)
          .up(0.08, 1.85, 0.08, c)
          .pop();
    }
    for (const [y, q] of [
      [0.95, 0.66],
      [1.65, 0.46],
    ]) {
      for (const x of both) r.box(0.05, 0.05, q, c2, (x * q) / 2, y, 0).box(q, 0.05, 0.05, c2, 0, y, (x * q) / 2);
    }
    r.push()
      .move(0, 1.62, 0)
      .rx(sway(s.age, 1.2, 0.5) * 0.7 + Math.sin(t * 0.9 - 0.6) * 0.2);
    drum(r, 0.13, 0.12, BRASS, -0.2);
    drum(r, 0.2, 0.2, GOLD, -0.4);
    drum(r, 0.25, 0.06, BRASS, -0.44);
    r.box(0.07, 0.12, 0.07, INK, 0, -0.48, 0).pop();
    r.up(0.5, 0.08, 0.5, INK, 0, 2.1, 0).up(0.2, 0.32, 0.2, IRON, 0, 2.18, 0).up(0.34, 0.06, 0.34, INK, 0, 2.5, 0);
    s.lit(s.age < 9 || Math.sin(t * 2.2) > 0.6);
    drum(r, 0.15, 0.24, s.n ? WET : c === YELLOW ? WHITE : c, 2.22);
    s.lit(false);
    r.box(0.46, 0.4, 0.04, c2, 0, 1.2, 0.42);
    word(r, '123456789'[s.i % 9], 0, 1.2, 0.45, 0.06, c2 === INK ? YELLOW : c);
    r.pop();
    // The ring of foam it sits in.
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12;
      const q = 1.12 + Math.sin(t * 1.3 + i) * 0.07;
      r.box(0.34, 0.03, 0.2, WHITE, Math.cos(a) * q, 0.02, Math.sin(a) * q);
    }
  },
  hear(s, fx) {
    fx.play(S.after([0, S.bell((s.i % 5) + 2)], [0, S.tin]), 1.1, 130);
    fx.wet(0, 0, 0, 0.6);
  },
};

// ---- Billboards
/** Two lines of up to six letters, as rows of dots. */
const sign = (a: string, b: string, ink = 'r') =>
  [a, b].flatMap(text => [
    ...Array.from({ length: 5 }, (_, j) => {
      const row = [...text]
        .map(l => {
          const n = +(letters[l] ?? (l === '!' ? '22202' : l === '?' ? '71202' : '00000'))[j];
          return (n & 4 ? ink : '.') + (n & 2 ? ink : '.') + (n & 1 ? ink : '.');
        })
        .join('.');
      const left = Math.floor((24 - row.length) / 2);
      return '.'.repeat(left) + row + '.'.repeat(24 - row.length - left);
    }),
  ]);
export const POSTERS: readonly (readonly string[])[] = [
  sign('KEEP', 'DRY!'),
  sign('NICE', 'SHOT!', 'b'),
  sign('MIND', 'DUCKS', 'g'),
  sign('LOOK', 'UP!', 'p'),
  // A duck, and somebody very pleased with themselves.
  [
    'ssssssssssssssssssssssss',
    'sssssssssyyyysssssssssss',
    'ssssssssyyykyyssssssssss',
    'ssssssssyyyyyooossssssss',
    'ssssssssyyyyyoosssssssss',
    'ysssssssyyyyssssssssssss',
    'yyyyyyyyyyyyysssssssssss',
    'syyyyddddyyyysssssssssss',
    'bbyyyyyyyyyybbbbbbbbbbbb',
    'bbbwwbbbbbbbbbbwwwbbbbbb',
  ],
  [
    'oooooooyyyyyyyyyyooooooo',
    'ooooooyyyyyyyyyyyyoooooo',
    'oooooyyykyyyyyykyyyooooo',
    'oooooyyykyyyyyykyyyooooo',
    'oooooyyyyyyyyyyyyyyooooo',
    'oooooykyyyyyyyyyykyooooo',
    'oooooykwwwwwwwwwwkyooooo',
    'ooooooykwwwwwwwwkyoooooo',
    'oooooooykkkkkkkkyooooooo',
    'oooooooooyyyyyyooooooooo',
  ], // The backs of them, which know something about the secrets (secrets.ts).
  // Five lights over a door.
  [
    'kkkkkkkkkkkkkkkkkkkkkkkk',
    'kkkookkbbkkllkkyykkppkkk',
    'kkkookkbbkkllkkyykkppkkk',
    'kkkkkkkkkkkkkkkkkkkkkkkk',
    'kkkkkkkttttttttttkkkkkkk',
    'kkkkkkkttyyyyyyttkkkkkkk',
    'kkkkkkkttyyyyyyttkkkkkkk',
    'kkkkkkkttyyyyyyttkkkkkkk',
    'kkkkkkkttyyyyyyttkkkkkkk',
    'nnnnnnnnnnnnnnnnnnnnnnnn',
  ],
  // A bottle, a way to go and a cross.
  [
    'cccccccccccccccccccccccc',
    'cccccccccccccccrrcccrrcc',
    'ccchhccccccccchcrrcrrccc',
    'cccllcccchchcccccrrrcccc',
    'ccllllhcccccccccrrcrrccc',
    'ccllllcccccccccrrcccrrcc',
    'ccllllcccccccccccccccccc',
    'ccllllcccccccccccccccccc',
    'ccllllcccccccccccccccccc',
    'cccccccccccccccccccccccc',
  ],
  // A bird, and what it sings, in the colours of the tubes that play it.
  [
    'ssssssssssssssssssssssss',
    'ssssssssssssrrssssssssss',
    'sssbbsssssssrrssyyssbbss',
    'ssbkbbssssssssssyyssbbss',
    'yybbbbbsssssssssssssssss',
    'ssoobbbbbsssssllssssssss',
    'ssoooobbbbbsssllssssssss',
    'sssooobbbsssssssssssssss',
    'hhhhhhhhhhhhhsssssssssss',
    'ssssssssssssssssssssssss',
  ],
  // Something red on a door, and a red lamp over it.
  [
    'llllllllllkkkkllllllllll',
    'llllllllllkrrkllllllllll',
    'llllllllllkkkkllllllllll',
    'lllllllbbbbbbbbbblllllll',
    'lllllllbccccccccblllllll',
    'lllllllbccclccccblllllll',
    'lllllllbccrrrrccblllllll',
    'lllllllbccrrrrccblllllll',
    'lllllllbccccccccblllllll',
    'gggggggggggggggggggggggg',
  ],
  // Something round and dark on its way down a well.
  [
    'ssssssssssskyyssssssssss',
    'sssssssssskkkkssssssssss',
    'ssssssssskkkkkksssssssss',
    'ssssssssskkkkkksssssssss',
    'sssssssssskkkkssssssssss',
    'ssssssssssssssssssssssss',
    'sssssttttttttttttttsssss',
    'sssssttbbbbbbbbbbttsssss',
    'sssssttttttttttttttsssss',
    'gggggggggggggggggggggggg',
  ],
  // Three stone faces, and what they are all looking at.
  [
    'oooooooooottttoooooooooo',
    'oooooooooottttoooooooooo',
    'ooooooooookttkoooooooooo',
    'oottttoooottttoooottttoo',
    'oottktoooottttooootkttoo',
    'ootttttooooooooootttttoo',
    'oottttooohhhhhhooottttoo',
    'oottttooohyyyyhooottttoo',
    'oottttooohhhhhhooottttoo',
    'nnnnnnnnnnnnnnnnnnnnnnnn',
  ],
];
const PAPER: Record<string, string> = {
  '.': WHITE,
  r: RED,
  b: BLUE,
  g: '#3f8a45',
  p: PURPLE,
  s: '#8fd0f2',
  y: YELLOW,
  k: INK,
  o: ORANGE,
  d: '#e0a52c',
  w: '#ffffff',
  t: STONE,
  n: '#c9b27a',
  c: '#f4e2b0',
  l: GREEN,
  h: '#7a4a2e',
};
const DOT = 0.365;
const SLATS = 12;
/** One slat of a poster, two dots wide, as it faces. */
function slat(r: Rig, of: readonly string[], i: number) {
  for (const c of [0, 1]) {
    for (let j = 0, e; j < 10; j = e) {
      const at = of[j][i * 2 + c];
      for (e = j + 1; e < 10 && of[e][i * 2 + c] === at; e++);
      r.box(DOT + 0.002, (e - j) * DOT, 0.05, PAPER[at] ?? WHITE, (c - 0.5) * DOT, (4.5 - (j + e - 1) / 2) * DOT, 0);
    }
  }
}
/**
 * The big ones by the road are made of slats. A splat turns them over one by one, to what is on the back, and then to
 * what is on the back of that.
 */
export const billboard: Kind = {
  name: 'billboard',
  where: [{ n: 9, on: 'road-billboard', room: 0, tall: 0, ways: 60 }],
  holds: [[0, 5.2, 0.15, 9, 4, 0.5]],
  rest: 2.4,
  size: 5,
  seen: 190,
  shade: 0,
  clean: true,
  look(r, s) {
    if (!s.n) return;
    const of = (n: number) => (n % 3 === 0 ? null : POSTERS[n % 3 === 1 ? s.is % 6 : 6 + (s.i % 6)]);
    const now = of(s.n);
    const was = of(s.n - 1);
    for (let i = 0; i < SLATS; i++) {
      const a = spring(s.age, 1.4, 6, i * 0.11) * Math.PI;
      const over = a > Math.PI / 2;
      const p = over ? now : was;
      if (!p && (over ? a > 2.9 : a < 0.05)) continue;
      r.push()
        .move((i - (SLATS - 1) / 2) * DOT * 2, 5.2, 0.5)
        .ry(over ? a - Math.PI : a);
      if (p) slat(r, p, i);
      else r.box(0.05, DOT * 10, 0.5, STEEL);
      r.pop();
    }
  },
  hear: (_, fx) =>
    fx.play(
      S.after([0, S.thud], ...Array.from({ length: SLATS }, (_, i) => [0.12 + i * 0.11, S.tick] as const), [
        1.5,
        S.clunk,
      ]),
      1.3,
      90,
    ),
};

const HEADS = [PINK, YELLOW, TEAL];
export const gumballs: Kind = {
  name: 'gumball machine',
  where: [
    {
      n: 4,
      at: ['Boardwalk Park', 'Stilt Town', 'Dry Gulch', 'Maple Mill', 'Geyser Basin', 'Smugglers’ Cove'],
      room: 0.45,
      tall: 1.7,
      ways: 3,
    },
  ],
  holds: [
    [0, 1.25, 0, 0.75, 0.75, 0.75],
    [0, 0.5, 0, 0.5, 0.8, 0.5],
  ],
  solid: [[0, 0, 0.26, 1.6]],
  rest: 0.9,
  size: 0.8,
  shade: 0.8,
  gives: { odds: 0.5, from: 2, of: ['paint', 'grenades'] },
  look(r, s) {
    const c = [RED, BLUE, PURPLE][s.is % 3];
    const k = sway(s.age, 5, 5) * 0.06;
    r.push().rz(k);
    drum(r, 0.27, 0.1, c);
    r.up(0.12, 0.45, 0.12, STEEL, 0, 0.08, 0)
      .up(0.36, 0.34, 0.36, c, 0, 0.5, 0)
      .up(0.42, 0.06, 0.42, STEEL, 0, 0.82, 0);
    r.push()
      .move(0, 0.68, 0.2)
      .rz(-ease(s.age, 0.4) * TAU)
      .box(0.2, 0.05, 0.05, STEEL)
      .box(0.05, 0.12, 0.04, STEEL)
      .pop()
      .box(0.12, 0.09, 0.08, STEEL, 0, 0.55, 0.19);
    // The globe, with every colour tumbling about behind the glass.
    const roll = s.age < 1.4 ? s.age * 4 : 0;
    r.push().move(0, 1.2, 0);
    for (let i = 0; i < 40; i++) {
      const a = i * 2.4 + roll * (0.6 + hash(i, 4));
      const y =
        -0.27 + Math.floor(i / 10) * 0.105 + (roll ? Math.abs(Math.sin(s.age * 9 + i)) * 0.14 * (1.4 - s.age) : 0);
      const q = Math.sqrt(Math.max(0, 0.085 - y * y)) * (i % 10 < 7 ? 0.95 : 0.45);
      r.push()
        .move(Math.cos(a) * q, y, Math.sin(a) * q)
        .ry(i)
        .rx(i)
        .box(0.105, 0.105, 0.105, PARTY[(i * 5) % 8])
        .pop();
    }
    for (let i = 0; i < 8; i++)
      r.push()
        .ry((i * TAU) / 8 + 0.39)
        .box(0.02, 0.4, 0.02, GLASS, 0, 0, 0.34)
        .push()
        .move(0, 0.24, 0.29)
        .rx(-0.75)
        .box(0.02, 0.15, 0.02, GLASS)
        .pop()
        .move(0, -0.24, 0.29)
        .rx(0.75)
        .box(0.02, 0.15, 0.02, GLASS)
        .pop();
    r.pop();
    drum(r, 0.2, 0.07, c, 1.5);
    drum(r, 0.1, 0.07, STEEL, 1.56);
    r.pop();
    // Three of them get away.
    if (s.n) {
      for (let i = 0; i < 3; i++) {
        const t = s.age - 0.45 - i * 0.18;
        if (t < 0 || t > 9) continue;
        const y = hop(t, 0.4 + i * 0.15, 4, 0.5) ?? 0;
        const d = 0.3 + Math.min(t, 2.6) * (0.55 + i * 0.15);
        const a = (hash(s.n, i) - 0.5) * 1.6;
        const q = 0.16 * (1 - ease(t, 0.5, 8.3));
        r.push()
          .move(Math.sin(a) * d, y + q / 2, Math.cos(a) * d)
          .rx(Math.min(t, 2.6) * 6);
        ball(r, q / 1.7, PARTY[(s.n * 3 + i) % 8]);
        r.pop();
      }
    }
  },
  hear(s, fx) {
    fx.play(
      S.after([0, S.winding(0.4)], [0.2, S.patter(9, 700)], [0.45, S.pop], [0.63, S.pop], [0.81, S.pop]),
      0.8,
      45,
    );
    fx.burst(0, 1.2, 0, WET, 4, 0.5);
  },
};

const FLOPS = 5.2;
/** How far each length of him bends over once there is no wind in him, down to the ground and then along it. */
const FALLEN = [0.25, 0.75, 0.85, 0.25, -0.35, -0.15, 0, 0];
/** One of those long thin men that dance over a fan. Splat him and the wind goes out of him, and then comes back. */
export const tubeman: Kind = {
  name: 'tube man',
  where: [
    {
      n: 3,
      at: ['Boardwalk Park', 'Dry Gulch', 'Granite Valley', 'Geyser Basin', 'Harvest Farm', 'Maple Mill'],
      room: 0.8,
      tall: 4.6,
      ways: 3,
    },
  ],
  holds: [[0, 2, 0, 1, 3.9, 1]],
  solid: [[0, 0, 0.36, 0.5]],
  rest: FLOPS + 0.6,
  size: 1.4,
  shade: 1.2,
  seen: 130,
  clean: true,
  gives: { odds: 0.4, of: ['paint', 'grenades', 'wings'] },
  look(r, s) {
    const c = HEADS[s.is % 3];
    const c2 = [BLUE, RED, ORANGE][s.is % 3];
    const air = s.age < FLOPS ? Math.max(1 - ease(s.age, 0.9), ease(s.age, 1.1, FLOPS - 1.1)) : 1;
    const t = s.now * (1 + 0.4 * air);
    drum(r, 0.42, 0.34, INK);
    drum(r, 0.44, 0.06, YELLOW, 0.14);
    r.box(0.16, 0.12, 0.3, IRON, 0.44, 0.1, 0);
    // Seven lengths of him, each bending on from the last.
    r.push().move(0, 0.32, 0);
    const sat = 1 - air;
    for (let i = 0; i < 8; i++) {
      const bend =
        Math.sin(t * 5.2 - i * 0.75) * 0.2 * air + sat * FALLEN[i] + (s.age < 0.6 ? Math.sin(s.age * 40) * 0.15 : 0);
      const l = 0.44 - i * 0.012;
      const w = 0.5 - i * 0.022;
      const puff = 0.35 + 0.65 * air;
      r.rz(bend).rx(Math.cos(t * 3.9 - i * 0.6) * 0.13 * air);
      r.up(w * (1 + sat * 0.3), l + 0.05, w * puff, i % 7 === 6 || i === 7 ? c : i & 1 ? c : c2, 0, 0, 0);
      if (i === 5) {
        for (const x of both) {
          r.push().move(x * 0.18, 0.3, 0);
          for (let j = 0; j < 4; j++) {
            r.rz(
              x *
                -(j
                  ? Math.sin(t * 7 - j * 1.1 + x) * 0.55 * air - sat * 0.3
                  : 0.85 + Math.sin(t * 6 + x) * 0.6 * air - sat * 1.9),
            );
            r.up(0.17, 0.34, 0.17 * puff, j & 1 ? c2 : c);
            r.move(0, 0.3, 0);
          }
          for (let j = 0; j < 3; j++)
            r.push()
              .rz((j - 1) * 0.5)
              .box(0.05, 0.24, 0.04, WHITE, 0, 0.14, 0)
              .pop();
          r.pop();
        }
      }
      if (i === 7) {
        r.push().move(0, 0.2, (w * puff) / 2 + 0.01);
        for (const x of both)
          r.box(0.11, 0.13 * (0.3 + 0.7 * air), 0.03, WHITE, x * 0.1, 0.08, 0).box(
            0.05,
            0.06 * (0.3 + 0.7 * air),
            0.035,
            INK,
            x * 0.1,
            0.07,
            0.005,
          );
        r.box(0.26, 0.07, 0.02, INK, 0, -0.08, 0).box(0.2, 0.03, 0.03, WHITE, 0, -0.06, 0).pop();
        for (let j = 0; j < 5; j++)
          r.push()
            .move(0, l, 0)
            .rz((j - 2) * 0.42 + Math.sin(t * 8 + j) * 0.2 * air)
            .box(0.05, 0.3, 0.04, YELLOW, 0, 0.14, 0)
            .pop();
      }
      r.move(0, l, 0);
    }
    r.pop();
  },
  hear(_, fx) {
    fx.play(S.after([0, S.deflate], [FLOPS - 1.2, S.inflate], [FLOPS, S.yelp]), 1, 60);
  },
};

const UP = 5.5;
const WIND = 1.5;
export const jack: Kind = {
  name: 'jack-in-the-box',
  where: [
    {
      n: 4,
      at: ['Boardwalk Park', 'The Maze', 'Lost Temple', 'Granite Valley', 'Sea Fort', 'Stilt Town', 'Fern Gorge'],
      room: 0.6,
      tall: 2.3,
      ways: 3,
    },
  ],
  holds: [
    [0, 0.42, 0, 0.9, 0.85, 0.9],
    [0, 1.5, 0, 0.7, 1.3, 0.7],
  ],
  solid: [[0, 0, 0.42, 0.8]],
  rest: UP + 1.4,
  size: 1,
  shade: 1.3,
  clean: true,
  gives: { odds: 0.45, of: ['grenades', 'paint', 'boots'] },
  look(r, s) {
    const c = [BLUE, PURPLE, RED][s.is % 3];
    const out = s.age >= WIND && s.age < WIND + UP;
    const a = s.age - WIND;
    const h = out ? Math.min(1.25, spring(a, 2.2, 2.4)) * (1 - ease(a, 0.35, UP - 0.35)) : 0;
    const wind = s.age < WIND;
    const jit = wind ? Math.sin(s.age * 40) * 0.012 : 0;
    r.push().move(jit, 0, 0);
    r.up(0.8, 0.74, 0.8, c, 0, 0.04, 0);
    for (const x of both) {
      for (const z of both) r.up(0.08, 0.8, 0.08, GOLD, x * 0.38, 0.01, z * 0.38);
    }
    for (const y of [0.04, 0.76]) r.box(0.86, 0.06, 0.86, GOLD, 0, y, 0);
    for (let i = 0; i < 4; i++)
      r.push()
        .ry((i * TAU) / 4)
        .move(0, 0.4, 0.405)
        .rz(0.785)
        .box(0.34, 0.34, 0.02, [YELLOW, PINK, YELLOW, PINK][i])
        .box(0.18, 0.18, 0.03, WHITE)
        .pop();
    r.push()
      .move(0.42, 0.4, 0)
      .rx(wind ? s.age * 9 : 0.4)
      .box(0.1, 0.05, 0.05, STEEL, 0.05, 0, 0)
      .box(0.04, 0.24, 0.05, STEEL, 0.1, 0.1, 0)
      .box(0.14, 0.07, 0.07, RED, 0.17, 0.21, 0)
      .pop();
    r.push()
      .move(0, 0.79, -0.4)
      .rx(h > 0.02 ? -Math.min(2.1, h * 3) : 0)
      .box(0.84, 0.05, 0.84, c, 0, 0.025, 0.4)
      .box(0.3, 0.02, 0.3, GOLD, 0, 0.055, 0.4)
      .pop();
    if (h > 0.02) {
      const tip = sway(a, 1.1, 0.5) * 0.7;
      r.push().move(0, 0.5, 0);
      const n = 7;
      for (let i = 0; i < n; i++) {
        r.rz(tip / n).move(0, 0.13 * h, 0);
        drum(r, 0.17, 0.045, i & 1 ? STEEL : IRON);
      }
      r.move(0, 0.06, 0);
      for (let i = 0; i < 6; i++)
        r.push()
          .ry((i * TAU) / 6)
          .box(0.12, 0.05, 0.3, i & 1 ? YELLOW : RED, 0, 0, 0.14)
          .pop();
      r.up(0.3, 0.16, 0.24, GREEN, 0, 0.02, 0);
      for (const x of both)
        r.push()
          .move(x * 0.16, 0.12, 0)
          .rz(-x * (1.2 + Math.sin(a * 9) * 0.5))
          .box(0.08, 0.3, 0.08, GREEN, 0, 0.14, 0)
          .box(0.12, 0.1, 0.1, WHITE, 0, 0.32, 0)
          .pop();
      ball(r, 0.2, WHITE, 0, 0.36, 0);
      r.box(0.09, 0.09, 0.09, RED, 0, 0.35, 0.21)
        .box(0.22, 0.06, 0.03, RED, 0, 0.25, 0.19)
        .box(0.15, 0.03, 0.035, WHITE, 0, 0.26, 0.19);
      for (const x of both)
        r.box(0.05, 0.09, 0.03, INK, x * 0.08, 0.43, 0.19)
          .box(0.09, 0.03, 0.03, BLUE, x * 0.09, 0.51, 0.18)
          .push()
          .move(x * 0.13, 0.5, 0)
          .rz(-x * 0.75)
          .up(0.14, 0.2, 0.14, x > 0 ? PURPLE : TEAL)
          .up(0.09, 0.12, 0.09, x > 0 ? PURPLE : TEAL, 0, 0.18, 0)
          .box(0.09, 0.09, 0.09, GOLD, 0, 0.34, 0)
          .pop();
      r.pop();
    }
    r.pop();
  },
  hear: (_, fx) =>
    fx.play(
      S.after(
        [0, S.winding(WIND - 0.1)],
        ...[0, 1, 2, 4, 2, 3].map((n, i) => [0.1 + i * 0.22, S.ding(n + 3)] as const),
        [WIND, S.boing],
        [WIND + 0.05, S.giggle],
        [WIND + UP, S.wood],
      ),
      1,
      65,
    ),
};

const BOILS = 4;
/** A kettle over the fires that are already burning about the island. */
export const kettle: Kind = {
  name: 'kettle',
  where: [{ n: 9, on: 'campfire', room: 0, tall: 0 }],
  holds: [[0, 1.05, 0, 0.6, 0.6, 0.6]],
  rest: BOILS + 0.5,
  size: 1.2,
  shade: 0,
  seen: 65,
  gives: { odds: 0.6, of: ['paint', 'grenades', 'smock'] },
  look(r, s) {
    const hot = s.age < BOILS;
    const k = hot ? Math.sin(s.age * 55) * 0.03 : 0;
    for (let i = 0; i < 3; i++)
      r.push()
        .ry((i * TAU) / 3)
        .move(0, 0, 0.85)
        .rx(-0.4)
        .up(0.07, 2.25, 0.07, DARK)
        .pop();
    r.box(0.2, 0.12, 0.2, WOOD, 0, 2, 0).box(0.02, 0.7, 0.02, IRON, 0, 1.65, 0);
    r.push()
      .move(0, 1.02, 0)
      .rz(k + sway(s.age, 1.4, 1) * 0.3)
      .rx(k);
    drum(r, 0.24, 0.3, '#3f6fae', -0.18);
    drum(r, 0.18, 0.09, '#3f6fae', 0.12);
    r.push().move(0, hot ? Math.abs(Math.sin(s.age * 22)) * 0.07 : 0, 0);
    drum(r, 0.13, 0.04, '#5a8fd0', 0.2);
    r.box(0.06, 0.07, 0.06, INK, 0, 0.27, 0).pop();
    r.push().move(0.24, 0, 0).rz(-0.7).box(0.09, 0.3, 0.09, '#3f6fae', 0, 0.06, 0).pop();
    for (const x of both)
      r.push()
        .move(x * 0.17, 0.26, 0)
        .rz(-x * 0.35)
        .box(0.03, 0.26, 0.03, IRON)
        .pop();
    r.box(0.3, 0.04, 0.05, IRON, 0, 0.39, 0);
    for (let i = 0; i < 5; i++)
      r.box(0.03, 0.03, 0.02, WHITE, Math.sin(i * 2) * 0.16, -0.05 + Math.cos(i * 3) * 0.07, 0.235);
    r.pop();
    if (hot) {
      for (let i = 0; i < 12; i++) {
        const f = (i / 12 + s.age * 0.9) % 1;
        const q = 0.08 + f * 0.3;
        r.box(
          q * (1 - f * 0.5),
          q * (1 - f * 0.5),
          q * (1 - f * 0.5),
          WHITE,
          0.38 + f * 0.7,
          1.2 + f * 1.5,
          Math.sin(i * 5) * 0.15 * f,
        );
      }
    }
  },
  hear: (_, fx) => fx.play(S.after([0, S.tin], [0.1, S.steam]), 1, 75),
};

const RIDES = 7;
export const rocket: Kind = {
  name: 'rocket ride',
  where: [
    { n: 2, at: ['Boardwalk Park', 'Dry Gulch', 'Stilt Town', 'Granite Valley'], room: 0.95, tall: 2.2, ways: 2 },
  ],
  holds: [[0, 1, 0, 0.9, 1.5, 1.9]],
  solid: [
    [0, 0.35, 0.45, 1.5],
    [0, -0.35, 0.45, 1.5],
  ],
  rest: RIDES,
  size: 1.3,
  shade: 2,
  gives: { odds: 0.5, of: ['paint', 'grenades', 'jets', 'boots'] },
  look(r, s) {
    const on = s.age < RIDES;
    const k = on ? Math.min(1, s.age * 2) * Math.min(1, (RIDES - s.age) * 2) : 0;
    const c = s.is ? TEAL : RED;
    r.up(0.9, 0.24, 1.3, IRON)
      .up(0.96, 0.07, 1.36, YELLOW, 0, 0.12, 0)
      .up(0.2, 0.3, 0.2, STEEL, 0, 0.24, 0)
      .up(0.24, 0.85, 0.2, IRON, 0.36, 0.2, -0.6)
      .box(0.16, 0.12, 0.03, YELLOW, 0.36, 0.9, -0.49)
      .box(0.02, 0.07, 0.03, INK, 0.36, 0.9, -0.48);
    r.push()
      .move(0, 0.95 + Math.sin(s.age * 4.4) * 0.12 * k, 0)
      .rx(-0.12 + Math.sin(s.age * 4.4 + 1) * 0.22 * k)
      .rz(Math.sin(s.age * 2.2) * 0.12 * k);
    r.box(0.56, 0.5, 1.2, WHITE)
      .box(0.42, 0.62, 1.1, WHITE)
      .box(0.44, 0.44, 0.34, c, 0, 0, 0.74)
      .box(0.28, 0.28, 0.26, c, 0, 0, 0.98)
      .box(0.12, 0.12, 0.2, c, 0, 0, 1.16)
      .box(0.6, 0.12, 0.14, c, 0, -0.05, 0.3)
      .box(0.3, 0.16, 0.44, INK, 0, 0.28, -0.05)
      .box(0.34, 0.26, 0.08, c, 0, 0.42, -0.3)
      .push()
      .move(0, 0.42, 0.22)
      .rx(0.5)
      .box(0.32, 0.22, 0.03, '#a9dcec')
      .pop();
    for (const x of both) {
      r.push()
        .move(x * 0.3, -0.12, -0.5)
        .rz(-x * 0.5)
        .box(0.5, 0.07, 0.4, c, x * 0.2, 0, -0.08)
        .pop();
      r.box(0.02, 0.2, 0.2, '#a9dcec', x * 0.285, 0.05, 0.1).box(0.05, 0.05, 0.05, GOLD, x * 0.36, 0.28, 0.12);
    }
    r.box(0.07, 0.42, 0.36, c, 0, 0.4, -0.55).box(0.36, 0.36, 0.14, IRON, 0, 0, -0.66);
    if (k) {
      s.lit(true);
      for (let i = 0; i < 7; i++) {
        const f = (i / 7 + s.age * 2.6) % 1;
        const q = 0.3 * (1 - f) * k;
        r.box(q, q, q, i % 3 ? ORANGE : YELLOW, Math.sin(i * 4 + s.age * 20) * 0.06, 0, -0.74 - f * 0.7);
      }
      for (let i = 0; i < 6; i++)
        r.box(0.06, 0.06, 0.03, Math.floor(s.age * 6 + i) % 3 ? CREAM : PARTY[i], (i - 2.5) * 0.14, 0.12, 0.66);
      s.lit(false);
    }
    r.pop();
  },
  hear: (_, fx) =>
    fx.play(
      S.after(
        [0, S.clunk],
        [0.2, S.whoosh],
        ...[0, 2, 4, 5, 4, 2, 0, 2, 4, 5, 7, 5, 4, 2, 0, 0].map((n, i) => [0.3 + i * 0.4, S.ding(n + 2)] as const),
        [RIDES - 0.2, S.clunk],
      ),
      0.9,
      60,
    ),
};

/**
 * Lost, a long way from any crossing. Its colours still mean something to whoever is near, or would if anyone obeyed
 * them.
 */
export const lights: Kind = {
  name: 'traffic light',
  where: [{ n: 2, by: 'road', room: 0.4, tall: 3.4 }],
  holds: [[0, 2.65, 0, 0.6, 1.3, 0.5]],
  rest: 0.3,
  size: 0.8,
  shade: 0.6,
  seen: 100,
  does(t) {
    t.n = (t.n % 4) + 1;
  },
  look(r, s) {
    const all = s.n === 4;
    r.up(0.36, 0.14, 0.36, IRON).up(0.12, 2.1, 0.12, IRON);
    r.push()
      .move(0, 2.65, 0)
      .rz(sway(s.age, 3, 3) * 0.12);
    r.box(0.42, 1.16, 0.34, '#e8b21f').box(0.46, 0.06, 0.38, INK, 0, 0.59, 0).box(0.46, 0.06, 0.38, INK, 0, -0.59, 0);
    [RED, YELLOW, GREEN].forEach((c, i) => {
      const y = 0.36 - i * 0.36;
      const on = all ? (Math.floor(s.age * 7 + i) % 2 === 0 && s.age < 8) || s.age >= 8 : (s.n || 1) - 1 === i;
      s.lit(on);
      disc(r, 0.13, 0.05, on ? c : '#4a4436', 0, y, 0.17);
      if (on) disc(r, 0.07, 0.07, WHITE, 0, y, 0.17);
      s.lit(false);
      r.box(0.32, 0.04, 0.18, INK, 0, y + 0.15, 0.25);
    });
    r.pop();
  },
  hear: (s, fx) =>
    fx.play(
      s.n === 4
        ? S.after([0, S.clunk], [0.1, S.honk], [0.6, S.honk])
        : S.after([0, S.clunk], [0.08, S.ding(8 - s.n * 2)]),
      0.8,
      50,
    ),
};
