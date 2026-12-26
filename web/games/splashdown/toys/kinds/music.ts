// Toys that ring, chime and play: bells, a gong, wind chimes, a piano left out in the rain, mushrooms to drum on, a
// jukebox, a weathercock and a cuckoo clock.
import type { Rig } from '../../../../kit/three/rig.ts';
import * as S from '../sounds.ts';
import type { Hold, Kind, Look } from '../toy.ts';
import {
  BLUE,
  BOARD,
  BRASS,
  BRONZE,
  CREAM,
  DARK,
  GOLD,
  GREEN,
  INK,
  IRON,
  LEAF,
  ORANGE,
  PARTY,
  PINK,
  PURPLE,
  RED,
  STONE,
  TAU,
  TEAL,
  WHITE,
  WOOD,
  YELLOW,
  both,
  clamp,
  disc,
  drum,
  during,
  ease,
  hash,
  sway,
  word,
} from '../craft.ts';

/** What the five notes of a chime are painted, so that a tune can be seen as well as heard. */
export const NOTES = [RED, YELLOW, GREEN, BLUE, PURPLE] as const;
/** A crotchet floating up from where it was played, and gone in a second and a half. */
export function crotchet(r: Rig, age: number, x: number, y: number, z: number, c: string) {
  if (!during(age, 0, 1.5)) return;
  const k = 1 - ease(age, 0.5, 1);
  r.push()
    .move(x + Math.sin(age * 4) * 0.12, y + age * 0.7, z)
    .scale(0.9 * k + 0.01)
    .box(0.16, 0.12, 0.08, c, 0, 0, 0)
    .box(0.04, 0.34, 0.05, c, 0.07, 0.18, 0)
    .box(0.14, 0.08, 0.05, c, 0.13, 0.32, 0)
    .pop();
}

const bellColours = [RED, BLUE, GREEN, TEAL, ORANGE];
export const bell: Kind = {
  name: 'bell',
  where: [
    {
      n: [4, 5],
      at: [
        'Lighthouse Point',
        'Sea Fort',
        'Granite Valley',
        'Harvest Farm',
        'Stilt Town',
        'Maple Mill',
        'Smugglers’ Cove',
      ],
      room: 0.9,
      tall: 2.8,
      ways: 5,
    },
  ],
  holds: [[0, 1.5, 0, 0.86, 0.95, 0.86]],
  solid: [
    [-0.68, 0, 0.13, 2.5],
    [0.68, 0, 0.13, 2.5],
  ],
  rest: 0.5,
  shade: 1.7,
  look(r, s) {
    for (const x of both)
      r.up(0.18, 2.24, 0.18, WOOD, x * 0.68, 0, 0)
        .up(0.34, 0.16, 0.42, STONE, x * 0.68, 0, 0)
        .push()
        .move(x * 0.52, 2.02, 0)
        .rz(x * 0.8)
        .box(0.1, 0.44, 0.1, DARK)
        .pop();
    r.up(1.72, 0.16, 0.2, DARK, 0, 2.2, 0);
    // A little roof over it, in the colour of its note.
    const c = bellColours[s.is % 5];
    for (const z of both)
      r.push()
        .move(0, 2.52, z * 0.2)
        .rx(z * 0.62)
        .box(1.9, 0.07, 0.56, c)
        .box(1.94, 0.05, 0.08, WHITE, 0, -0.03, z * 0.27)
        .pop();
    r.up(1.94, 0.08, 0.1, WHITE, 0, 2.63, 0);
    r.push()
      .move(0, 2.16, 0)
      .rx(sway(s.age, 0.85, 0.55) * 0.75);
    r.up(0.12, 0.16, 0.12, IRON, 0, -0.14, 0);
    drum(r, 0.17, 0.1, BRASS, -0.24);
    drum(r, 0.26, 0.2, GOLD, -0.44);
    drum(r, 0.31, 0.3, BRASS, -0.74);
    drum(r, 0.36, 0.06, GOLD, -0.62);
    drum(r, 0.42, 0.1, BRONZE, -0.84);
    r.push()
      .move(0, -0.4, 0)
      .rx(sway(s.age - 0.12, 0.85, 0.5) * -0.5)
      .up(0.05, 0.42, 0.05, IRON, 0, -0.5, 0)
      .box(0.14, 0.14, 0.14, INK, 0, -0.52, 0)
      .pop();
    r.up(0.04, 0.5, 0.04, '#d9c08a', 0, -1.44, 0.02).box(0.08, 0.1, 0.08, RED, 0, -1.44, 0.02).pop();
  },
  hear: (s, fx) => fx.play(S.bell((s.is % 5) - 1), 1.5, 170),
};

export const gong: Kind = {
  name: 'gong',
  where: [{ n: 2, at: ['Lost Temple', 'Mirror Lake', 'Fern Gorge', 'Giant Grove'], room: 1.35, tall: 3 }],
  holds: [[0, 1.42, 0, 1.75, 1.75, 0.3]],
  solid: [
    [-1.2, 0, 0.16, 2.6],
    [1.2, 0, 0.16, 2.6],
  ],
  rest: 1.2,
  size: 1.8,
  shade: 2.6,
  seen: 90,
  look(r, s) {
    const c = '#c43a2c';
    const c2 = '#8f2620';
    for (const x of both)
      r.up(0.2, 2.55, 0.2, c, x * 1.2, 0, 0)
        .up(0.3, 0.14, 1, c2, x * 1.2, 0, 0)
        .up(0.24, 0.12, 0.24, GOLD, x * 1.2, 2.5, 0)
        .box(0.12, 0.5, 0.5, c2, x * 1.2, 0.3, 0);
    r.up(3, 0.18, 0.26, c, 0, 2.6, 0).up(3.4, 0.12, 0.34, c2, 0, 2.78, 0);
    for (const x of both)
      r.push()
        .move(x * 1.7, 2.9, 0)
        .rz(x * 0.5)
        .box(0.4, 0.12, 0.34, c2)
        .pop();
    r.up(2.3, 0.12, 0.14, c2, 0, 0.32, 0);
    r.push()
      .move(0, 2.6, 0)
      .rx(sway(s.age, 1.1, 0.6) * 0.34);
    for (const x of both) r.box(0.04, 0.5, 0.04, '#e6cf9a', x * 0.4, -0.25, 0);
    // It shivers as it sounds.
    const buzz = s.age < 3 ? Math.sin(s.age * 90) * 0.012 * (1 - s.age / 3) : 0;
    r.move(buzz, -1.18, 0);
    disc(r, 0.88, 0.1, BRONZE);
    disc(r, 0.76, 0.14, '#d6973f');
    disc(r, 0.5, 0.17, BRONZE);
    disc(r, 0.27, 0.26, GOLD);
    r.pop();
    // The stick it was once beaten with.
    r.push().move(1.62, 0, 0.2).rz(-0.16).up(0.06, 1, 0.06, DARK).box(0.2, 0.26, 0.2, CREAM, 0, 1.05, 0).pop();
    // The sound, going out.
    s.lit(true);
    for (const late of [0, 0.35, 0.7]) {
      if (during(s.age, late, late + 1.1)) {
        const a = (s.age - late) / 1.1;
        for (let i = 0; i < 14; i++) {
          const t = (i / 14) * TAU;
          const q = 0.9 + a * 2.6;
          const z = 0.09 * (1 - a);
          r.box(z, z, z, GOLD, Math.cos(t) * q, 1.42 + Math.sin(t) * q, 0.1);
        }
      }
    }
    s.lit(false);
  },
  hear: (_, fx) => fx.play(S.gong, 1.8, 260),
};

/** Notes in the tune a songbird has on its mind, and how many of them there are to know. */
const TUNE = 4;
const KNOWN = 5 ** TUNE;
const OVER = 8.5;
const BEAT = 0.55;
/** Which tube each of them is, from the number the tune was dealt as, one more than nothing. */
const tuneOf = (is: number) => Array.from({ length: TUNE }, (_, i) => Math.floor((is - 1) / 5 ** i) % 5);
const TUBES: readonly Hold[] = [0, 1, 2, 3, 4].map(
  i => [(i - 2) * 0.42, 1.5 + i * 0.09, 0, 0.3, 1.5 - i * 0.18, 0.34] as const,
);
export const chimes: Kind = {
  name: 'chimes',
  where: [
    {
      n: 3,
      at: ['Geyser Basin', 'Giant Grove', 'Mirror Lake', 'The Maze', 'Lost Temple', 'Fern Gorge'],
      room: 1.3,
      tall: 2.8,
    },
  ],
  holds: TUBES,
  solid: [
    [-1.22, 0, 0.13, 2.6],
    [1.22, 0, 0.13, 2.6],
  ],
  rest: 0.06,
  size: 1.8,
  tall: 3.4,
  shade: 2.4,
  clean: true,
  always: true,
  /**
   * One of them each match has a bird on it, with a tune it can't get out of its head. Never the same note all the way
   * through.
   */
  start(t, w) {
    if (w.toys.find(o => o.k === chimes) === t) {
      do t.is = 1 + Math.floor(w.host.rnd() * KNOWN);
      while (new Set(tuneOf(t.is)).size < 3);
    }
  },
  does(t, by, on, w) {
    if (!t.is || t.n) return;
    t.mind = [...t.mind, on].slice(-TUNE);
    if (tuneOf(t.is).join() !== t.mind.join()) return;
    t.n = 1;
    t.on = 20;
    w.learnt(by, 'tune');
    w.later(1.4, () =>
      w.pay(t, w.pick(['boots', 'wings', 'radar', 'hook', 'jets', 'sniper', 'sentry'] as const), 'smock', 'grenades'),
    );
  },
  look(r, s) {
    hung(r, s);
    if (s.is) bird(r, s);
  },
  hear(s, fx) {
    if (s.on < 20) {
      fx.play(S.chime(s.on), 1.1, 90);
      return;
    }
    fx.play(
      S.after([0, S.chime(tuneOf(s.is)[TUNE - 1])], [0.5, S.fanfare(true)], [0.6, S.chirp(7)], [0.8, S.chirp(9)]),
      1.3,
      130,
    );
    for (const c of NOTES) fx.burst(0, 2.9, 0, c, 8, 1.2);
  },
  /** It whistles it over and over, and waits while anybody plays. */
  runs(s, fx, dt) {
    if (!s.is || s.n || s.age < 3) return;
    const at = s.clock % OVER;
    tuneOf(s.is).forEach((n, i) => {
      if (during(at - i * BEAT, 0, dt)) fx.play(S.chirp(n), 1.5);
    });
  },
};
/** A round little bird on top of the chimes, whose notes are the colours of the tubes that play them. */
function bird(r: Rig, s: Look) {
  const at = s.clock % OVER;
  const sings = !s.n && s.age > 3 && at < TUNE * BEAT;
  const beak = sings && at % BEAT < 0.3 ? 0.06 : 0;
  const glad = s.n ? s.since(20) : 1e4;
  const loop = glad < 5 ? glad / 5 : 0;
  const a = loop * TAU * 3;
  const far = Math.sin(loop * Math.PI) * 2.4;
  if (sings)
    tuneOf(s.is).forEach((n, i) => {
      crotchet(r, at - i * BEAT, (i - 1.5) * 0.5, 3.1, 0.2, NOTES[n]);
    });
  r.push()
    .move(Math.sin(a) * far, 2.76 + Math.sin(loop * Math.PI) * 1.6 + (beak ? 0.02 : 0), (Math.cos(a) - 1) * far)
    .ry(loop ? a + Math.PI / 2 : Math.sin(s.now * 0.7) * 0.5)
    .rx(beak * -2);
  const flap = loop ? Math.sin(glad * 40) * 0.9 : 0;
  r.up(0.24, 0.24, 0.3, '#2f9be0', 0, 0.06, 0)
    .up(0.2, 0.18, 0.22, '#2f9be0', 0, 0.27, 0.06)
    .up(0.18, 0.16, 0.06, '#ffb14a', 0, 0.08, 0.14)
    .up(0.06, 0.1, 0.06, '#1f78b8', 0, 0.43, 0.04);
  for (const x of both) {
    r.up(0.03, 0.07, 0.03, ORANGE, x * 0.05, 0, 0.02).box(0.04, 0.05, 0.03, INK, x * 0.08, 0.38, 0.175);
    r.push()
      .move(x * 0.12, 0.24, 0)
      .rz(x * flap)
      .box(0.05, 0.15, 0.24, '#1f78b8', x * 0.02, -0.05, -0.02)
      .pop();
  }
  r.box(0.07, 0.03, 0.1, YELLOW, 0, 0.35 + beak * 0.3, 0.21)
    .box(0.06, 0.025, 0.08, YELLOW, 0, 0.32 - beak * 0.5, 0.2)
    .push()
    .move(0, 0.2, -0.16)
    .rx(0.5 + Math.sin(s.now * 5) * 0.08)
    .box(0.12, 0.04, 0.22, '#1f78b8', 0, 0, -0.08)
    .pop()
    .pop();
}
/** Five long tubes in a bent-wood arch, each banded in the colour of its note. */
export function hung(r: Rig, s: Look) {
  for (const x of both) {
    r.up(0.17, 2.3, 0.17, BOARD, x * 1.22, 0, 0)
      .up(0.42, 0.14, 0.42, STONE, x * 1.22, 0, 0)
      .push()
      .move(x * 1.05, 2.4, 0)
      .rz(x * 0.75)
      .box(0.16, 0.6, 0.17, BOARD)
      .pop();
    r.box(0.1, 0.34, 0.08, LEAF, x * 1.22, 1.7, 0.1).box(0.2, 0.16, 0.06, LEAF, x * 1.16, 0.9, 0.1);
  }
  r.up(1.9, 0.17, 0.17, BOARD, 0, 2.52, 0).up(0.5, 0.1, 0.24, WOOD, 0, 2.67, 0);
  for (let i = 0; i < 5; i++) {
    const age = s.since(i);
    const l = 1.4 - i * 0.19;
    const x = (i - 2) * 0.42;
    r.push()
      .move(x, 2.5, 0)
      .rx(sway(age, 1.3, 0.8) * 0.4 + Math.sin(s.now * 1.1 + i * 1.3) * 0.025)
      .rz(Math.sin(s.now * 0.8 + i) * 0.02);
    r.box(0.02, 0.36, 0.02, CREAM, 0, -0.18, 0)
      .up(0.13, l, 0.13, i & 1 ? '#e2c98a' : '#d8b86a', 0, -0.36 - l, 0)
      .up(0.16, 0.06, 0.16, WHITE, 0, -0.42, 0);
    s.lit(age < 0.6)
      .up(0.17, 0.2, 0.17, NOTES[i], 0, -0.36 - l * 0.55, 0)
      .up(0.17, 0.09, 0.17, NOTES[i], 0, -0.36 - l + 0.03, 0);
    s.lit(false).pop();
    crotchet(r, age, x, 1.6, 0.35, NOTES[i]);
  }
}

const KEYS: readonly Hold[] = [
  ...Array.from({ length: 8 }, (_, i) => [(i - 3.5) * 0.19, 0.78, 0.16, 0.19, 1.1, 0.66] as const),
  [0, 0.7, -0.22, 1.66, 1.4, 0.3],
];
export const piano: Kind = {
  name: 'piano',
  where: [
    { n: 3, at: ['Dry Gulch', 'Boardwalk Park', 'Red Canyon', 'Smugglers’ Cove', 'Thunder Peaks'], room: 1, tall: 1.8 },
  ],
  holds: KEYS,
  solid: [
    [-0.52, 0, 0.38, 1.34],
    [0, 0, 0.38, 1.34],
    [0.52, 0, 0.38, 1.34],
  ],
  rest: 0.05,
  shade: 2,
  gives: { odds: 0.5, from: 10, of: ['grenades', 'paint', 'smock'] },
  look(r, s) {
    const c = '#7a4a2e';
    const c2 = '#5b3420';
    const thunk = sway(s.since(8), 5, 5) * 0.03;
    r.push()
      .move(0, 0, thunk)
      .up(1.56, 1.2, 0.42, c, 0, 0.08, -0.16)
      .up(1.7, 0.08, 0.56, c2, 0, 1.28, -0.12)
      .up(1.66, 0.1, 0.72, c2, 0, 0, 0);
    for (const x of both)
      r.up(0.12, 0.72, 0.36, c2, x * 0.77, 0, 0.2)
        .up(0.12, 0.2, 0.42, c, x * 0.77, 0.72, 0.18)
        .box(0.05, 0.05, 0.16, BRASS, x * 0.6, 0.98, 0.12)
        .box(0.08, 0.14, 0.08, CREAM, x * 0.6, 1.08, 0.18);
    // Panels, music on its rest and a keyboard with a tooth missing.
    r.box(1.2, 0.34, 0.03, '#8f5a38', 0, 1.08, 0.06)
      .box(1.2, 0.5, 0.03, '#8f5a38', 0, 0.36, 0.06)
      .up(1.5, 0.06, 0.34, c2, 0, 0.7, 0.2)
      .box(0.62, 0.36, 0.02, WHITE, 0, 1.1, 0.09);
    for (let i = 0; i < 4; i++) r.box(0.5, 0.012, 0.01, INK, 0, 1.2 - i * 0.07, 0.102);
    for (let i = 0; i < 8; i++) {
      const down = s.since(i) < 0.18 ? 0.03 : 0;
      const lit = s.since(i) < 0.3;
      r.up(0.178, 0.05, 0.28, lit ? PARTY[i] : WHITE, (i - 3.5) * 0.185, 0.77 - down, 0.23);
      if (i % 7 !== 2 && i % 7 !== 6 && i < 7) r.up(0.09, 0.06, 0.16, INK, (i - 3) * 0.185, 0.8, 0.17);
    }
    for (const x of both) r.box(0.08, 0.04, 0.16, BRASS, x * 0.12, 0.1, 0.3);
    // A flowerpot and a moth-eaten stool.
    r.up(0.2, 0.18, 0.2, '#c8623c', -0.6, 1.36, -0.14)
      .up(0.05, 0.24, 0.05, LEAF, -0.6, 1.54, -0.14)
      .box(0.18, 0.12, 0.18, PINK, -0.6, 1.82, -0.14);
    drum(r, 0.24, 0.1, RED, 0.44, 0.1, 0.86);
    r.up(0.1, 0.44, 0.1, c2, 0.1, 0, 0.86).up(0.4, 0.05, 0.08, c2, 0.1, 0, 0.86).up(0.08, 0.05, 0.4, c2, 0.1, 0, 0.86);
    r.pop();
    for (let i = 0; i < 8; i++) crotchet(r, s.since(i), (i - 3.5) * 0.185, 1.35, 0.2, PARTY[i]);
  },
  hear(s, fx) {
    if (s.on < 8) {
      fx.play(S.key(s.on), 1, 80);
    } else {
      fx.play(S.wood, 0.7);
      for (const i of [-3, 0, 1]) fx.play(S.key(i), 0.5, 80);
    }
  },
};

/** Round a clearing: where each stands, how big it is and what colour. */
const CAPS = [
  [-0.85, 0.1, 0.5, '#e2483d'],
  [-0.2, -0.5, 0.42, '#e8662f'],
  [0.45, -0.25, 0.36, '#e2483d'],
  [0.95, 0.25, 0.3, '#d8407a'],
  [0.2, 0.55, 0.24, '#e8662f'],
] as const;
export const mushrooms: Kind = {
  name: 'mushrooms',
  where: [
    {
      n: 3,
      at: ['Giant Grove', 'Fern Gorge', 'Lost Temple', 'Thunder Peaks'],
      room: 1.2,
      tall: 1.2,
      ground: ['grass'],
    },
    { n: 1, by: 'woods', room: 1.2, tall: 1.2, ground: ['grass'] },
  ],
  holds: CAPS.map(([x, z, q]) => [x, q * 1.35, z, q * 2.1, q * 1.4, q * 2.1] as const),
  rest: 0.05,
  size: 1.6,
  shade: 0,
  clean: true,
  gives: { odds: 0.35, from: 8, of: ['paint', 'grenades'] },
  look(r, s) {
    CAPS.forEach(([x, z, q, c], i) => {
      const age = s.since(i);
      const flat = 1 - clamp(sway(age, 3.2, 5) * 1.2, -0.3, 0.5);
      const wide = 1 + (1 - flat) * 0.35;
      r.push()
        .move(x, 0, z)
        .rz((hash(i, 3) - 0.5) * 0.2)
        .up(q * 0.62, q * 1.5 * flat, q * 0.62, CREAM)
        .up(q * 0.8, q * 0.16, q * 0.8, '#e9dcc0');
      r.move(0, q * 1.2 * flat, 0);
      drum(r, q * wide, q * 0.42 * flat, c);
      drum(r, q * 0.74 * wide, q * 0.3 * flat, c, q * 0.4 * flat);
      drum(r, q * 1.02 * wide, q * 0.1, '#f7dcc0', -q * 0.06);
      for (let j = 0; j < 5; j++) {
        const a = (j * TAU) / 5 + i;
        const d = q * 0.62 * wide;
        r.box(q * 0.24, q * 0.12, q * 0.24, WHITE, Math.cos(a) * d, q * 0.45 * flat, Math.sin(a) * d);
      }
      r.box(q * 0.3, q * 0.1, q * 0.3, WHITE, 0, q * 0.72 * flat, 0).pop();
      // Spores, puffed out.
      if (during(age, 0, 1.4)) {
        for (let j = 0; j < 8; j++) {
          const a = hash(j, i) * TAU;
          const d = q + age * (0.4 + hash(i, j) * 0.5);
          const k = 0.05 * (1 - age / 1.4);
          r.box(k, k, k, '#fff2c8', x + Math.cos(a) * d, q * 1.4 + age * 0.8 * hash(j, 7), z + Math.sin(a) * d);
        }
      }
    });
    for (let i = 0; i < 6; i++)
      r.up(0.05, 0.2 + hash(i) * 0.14, 0.05, LEAF, Math.cos(i * 1.1) * 1.15, 0, Math.sin(i * 1.1) * 0.85);
  },
  hear: (s, fx) => fx.play(S.tub([-5, -3, -1, 1, 3][s.on]), 1, 75),
};

const PLAYS = 9.4;
export const jukebox: Kind = {
  name: 'jukebox',
  where: [
    {
      n: 2,
      at: ['Dry Gulch', 'Boardwalk Park', 'Geyser Basin', 'Maple Mill', 'Stilt Town', 'Granite Valley'],
      room: 0.55,
      tall: 1.8,
      by: 'wall',
      ways: 4,
    },
    { n: 1, at: ['Boardwalk Park'], room: 0.7, tall: 1.8, ways: 4 },
  ],
  holds: [[0, 0.8, 0, 1, 1.65, 0.7]],
  solid: [[0, 0, 0.5, 1.7]],
  rest: PLAYS + 0.3,
  shade: 1.4,
  look(r, s) {
    const on = s.age < PLAYS;
    const beat = on ? Math.abs(Math.sin(s.age * 8.3)) * 0.035 : 0;
    const shift = Math.floor(on ? s.age * 5 : s.now * 0.6);
    r.push()
      .move(0, beat, 0)
      .rz(on ? Math.sin(s.age * 8.3) * 0.025 : 0);
    r.up(0.94, 1.12, 0.56, '#9c4a2c', 0, 0.06, 0)
      .up(1.02, 0.12, 0.64, INK, 0, 0, 0)
      .up(0.8, 0.26, 0.54, '#9c4a2c', 0, 1.18, 0)
      .up(0.56, 0.16, 0.52, '#9c4a2c', 0, 1.42, 0);
    // Tubes of light bent round it, running while it plays.
    s.lit(true);
    const tube = (i: number) => PARTY[(i + 800 - shift) % 6];
    for (const x of both) {
      for (let i = 0; i < 4; i++) r.box(0.09, 0.27, 0.08, tube(i), x * 0.42, 0.26 + i * 0.28, 0.29);
      r.push()
        .move(x * 0.33, 1.33, 0.29)
        .rz(x * 0.7)
        .box(0.09, 0.3, 0.08, tube(4))
        .pop();
    }
    r.box(0.52, 0.09, 0.08, tube(5), 0, 1.47, 0.29);
    // The window, a record going round behind it, and rows of buttons.
    r.box(0.62, 0.4, 0.04, on ? '#ffe9a8' : '#e8c777', 0, 1.02, 0.275);
    s.lit(false);
    r.push()
      .move(0, 1, 0.31)
      .rz(on ? -s.age * 5 : 0.3);
    disc(r, 0.17, 0.02, INK);
    r.box(0.1, 0.1, 0.03, PARTY[s.n % 8])
      .box(0.02, 0.26, 0.025, IRON)
      .pop();
    for (let i = 0; i < 5; i++) {
      for (let j = 0; j < 2; j++)
        r.box(0.08, 0.05, 0.04, (i + j) & 1 ? WHITE : RED, (i - 2) * 0.12, 0.72 - j * 0.08, 0.3);
    }
    r.box(0.56, 0.36, 0.04, '#6b2f1c', 0, 0.36, 0.285);
    for (let i = 0; i < 5; i++) r.box(0.05, 0.36, 0.05, BRASS, (i - 2) * 0.12, 0.36, 0.29);
    disc(r, 0.09, 0.06, GOLD, 0, 1.52, 0.28);
    r.pop();
    if (on) {
      for (let i = 0; i < 4; i++)
        crotchet(
          r,
          (s.age + i * 0.42) % 1.7,
          (hash(i, Math.floor((s.age + i * 0.42) / 1.7)) - 0.5) * 1.1,
          1.6,
          0.2,
          PARTY[(i + s.n) % 8],
        );
    }
  },
  hear: (s, fx) => fx.play(S.record(s.n + s.is), 0.95, 80),
};

/** The compass, as twenty-four points of a weathercock's plate. */
const POINTS = 24;
export const weathercock: Kind = {
  name: 'weathercock',
  where: [
    {
      n: 4,
      at: ['Harvest Farm', 'Lighthouse Point', 'Granite Valley', 'Maple Mill', 'Red Canyon', 'Stilt Town', 'Dry Gulch'],
      room: 0.6,
      tall: 3.4,
    },
  ],
  holds: [[0, 2.95, 0, 1.4, 1.1, 1.4]],
  solid: [[0, 0, 0.16, 2.5]],
  rest: 1.5,
  size: 1,
  shade: 0.7,
  seen: 85,
  gives: { odds: 0.2, of: ['paint', 'grenades'] },
  /** Once it has stopped it points at whoever is nearest, other than the one who set it going. */
  does(t, by, _, w) {
    const p = w.nearest(t, 400, by);
    const a = p ? Math.atan2(p.body.x - t.x, p.body.z - t.z) : w.host.rnd() * TAU;
    t.n++;
    t.on = Math.round(((a - t.yaw) / TAU) * POINTS + POINTS * 4) % POINTS;
  },
  look(r, s) {
    r.up(0.42, 0.2, 0.42, STONE).up(0.1, 2.5, 0.1, IRON, 0, 0.1, 0);
    drum(r, 0.12, 0.1, BRASS, 1.3);
    r.up(0.9, 0.035, 0.035, IRON, 0, 2.2, 0).up(0.035, 0.035, 0.9, IRON, 0, 2.2, 0);
    for (const [ch, a] of [
      ['N', Math.PI],
      ['E', Math.PI / 2],
      ['S', 0],
      ['W', -Math.PI / 2],
    ] as const) {
      r.push().ry(a).move(0, 2.24, 0.5);
      word(r, ch, 0, 0, 0, 0.035, BRASS);
      r.pop();
    }
    const left = clamp(1 - s.age / 5.5);
    const wind = Math.sin(s.now * 0.7 + s.i) * 0.05 + Math.sin(s.now * 1.9) * 0.02;
    r.push()
      .move(0, 2.62, 0)
      .ry((s.n ? s.on / POINTS : hash(s.i)) * TAU + left ** 2.4 * 40 + wind);
    // An arrow along z, and the bird over it.
    r.box(0.05, 0.05, 1.15, BRASS, 0, 0, 0)
      .push()
      .move(0, 0, 0.6)
      .rx(Math.PI / 4)
      .box(0.05, 0.2, 0.2, GOLD)
      .pop()
      .box(0.04, 0.3, 0.2, GOLD, 0, 0.02, -0.5);
    r.up(0.07, 0.26, 0.42, RED, 0, 0.12, 0.02)
      .up(0.07, 0.3, 0.16, RED, 0, 0.32, 0.18)
      .box(0.05, 0.07, 0.12, GOLD, 0, 0.56, 0.3)
      .box(0.06, 0.1, 0.18, '#ff7a5c', 0, 0.67, 0.18)
      .box(0.06, 0.12, 0.05, '#ff7a5c', 0, 0.45, 0.27)
      .box(0.075, 0.04, 0.04, INK, 0, 0.57, 0.2);
    for (let i = 0; i < 4; i++)
      r.push()
        .move(0, 0.3, -0.18)
        .rx(0.5 + i * 0.34)
        .box(0.055, 0.42, 0.09, [TEAL, BLUE, TEAL, GREEN][i], 0, 0.2, 0)
        .pop();
    r.box(0.09, 0.14, 0.22, '#c43a2c', 0, 0.27, 0);
    r.pop();
  },
  hear: (_, fx) => fx.play(S.squeal(11), 1.1, 70),
};

const COMES = 0.35;
const EACH = 0.95;
export const cuckoo: Kind = {
  name: 'cuckoo',
  where: [{ n: 3, at: ['Thunder Peaks', 'Granite Valley', 'Mirror Lake', 'Giant Grove'], room: 0.75, tall: 2.9 }],
  holds: [[0, 1.85, 0, 1.15, 1.5, 0.65]],
  solid: [[0, 0, 0.2, 2.6]],
  rest: 3.6,
  shade: 0.9,
  gives: { odds: 0.3, of: ['paint', 'smock'] },
  look(r, s) {
    r.up(0.24, 1.4, 0.24, DARK).up(0.6, 0.14, 0.6, DARK).box(0.4, 0.12, 0.3, WOOD, 0, 1.3, 0);
    r.up(0.92, 0.9, 0.46, '#8a5530', 0, 1.36, 0).up(1, 0.08, 0.54, DARK, 0, 1.34, 0);
    for (const x of both) r.up(0.07, 0.9, 0.5, DARK, x * 0.45, 1.36, 0);
    for (const x of both)
      r.push()
        .move(x * 0.33, 2.5, 0)
        .rz(-x * 0.78)
        .box(0.98, 0.09, 0.72, '#5f7f3a')
        .box(0.98, 0.05, 0.74, '#7fa04e', 0, 0.05, 0)
        .box(0.06, 0.12, 0.76, WHITE, x * 0.47, 0, 0)
        .pop();
    r.up(0.5, 0.36, 0.42, '#8a5530', 0, 2.24, 0).up(0.24, 0.3, 0.4, '#8a5530', 0, 2.5, 0);
    // The dial, a leaf at each corner, and the pendulum and its two fir cones.
    disc(r, 0.29, 0.05, CREAM, 0, 1.72, 0.24);
    disc(r, 0.33, 0.03, DARK, 0, 1.72, 0.232);
    for (let i = 0; i < 12; i++)
      r.box(0.03, 0.03, 0.02, INK, Math.sin((i * TAU) / 12) * 0.23, 1.72 + Math.cos((i * TAU) / 12) * 0.23, 0.275);
    const run = s.age < 3 ? s.age * 9 : 0;
    for (const [l, a] of [
      [0.2, s.now * 0.05 + run],
      [0.13, s.now * 0.004 + 2 + run / 12],
    ])
      r.push()
        .move(0, 1.72, 0.285)
        .rz(-a)
        .box(0.03, l, 0.015, INK, 0, l / 2, 0)
        .pop();
    for (const x of both)
      r.push()
        .move(x * 0.36, 1.46, 0.25)
        .rz(x * 0.6)
        .box(0.2, 0.1, 0.05, LEAF)
        .pop()
        .box(0.02, 0.5 - x * 0.12, 0.02, BRASS, x * 0.2, 1.1 + x * 0.06, 0.2)
        .box(0.1, 0.18, 0.1, '#6b4426', x * 0.2, 0.8 + x * 0.12, 0.2);
    r.push()
      .move(0, 1.36, 0.16)
      .rz(Math.sin(s.now * 3.4) * 0.22)
      .box(0.03, 0.44, 0.02, DARK, 0, -0.22, 0);
    disc(r, 0.1, 0.04, BRASS, 0, -0.46, 0);
    r.pop();
    // Out it comes, three times.
    let k = 0;
    for (let i = 0; i < 3; i++)
      k = Math.max(k, ease(s.age, 0.12, COMES + i * EACH - 0.1) - ease(s.age, 0.16, COMES + i * EACH + 0.55));
    const ajar = ease(s.age, 0.15, 0.1) - ease(s.age, 0.2, 3);
    r.box(0.3, 0.32, 0.02, '#3a2416', 0, 2.22, 0.23);
    for (const x of both)
      r.push()
        .move(x * 0.16, 2.22, 0.24)
        .ry(x * ajar * 2)
        .box(0.16, 0.32, 0.03, RED, -x * 0.08, 0, 0)
        .box(0.04, 0.04, 0.04, GOLD, -x * 0.13, 0, 0.02)
        .pop();
    if (k > 0.02) {
      r.push().move(0, 2.2, 0.08 + k * 0.5);
      r.box(0.04, 0.04, 0.6, IRON, 0, -0.1, -0.2)
        .box(0.16, 0.16, 0.24, YELLOW)
        .box(0.14, 0.14, 0.14, YELLOW, 0, 0.13, 0.08)
        .box(0.06, 0.05, 0.12, ORANGE, 0, 0.12, 0.2);
      for (const x of both)
        r.box(0.03, 0.04, 0.04, INK, x * 0.07, 0.17, 0.12)
          .push()
          .move(x * 0.09, 0.02, -0.02)
          .rz(-x * (0.4 + k * 0.9))
          .box(0.03, 0.14, 0.18, ORANGE, 0, -0.05, 0)
          .pop();
      r.pop();
    }
  },
  hear: (_, fx) => {
    fx.play(
      S.after([0, S.clunk], [COMES, S.cuckoo], [COMES + EACH, S.cuckoo], [COMES + 2 * EACH, S.cuckoo], [3.05, S.clunk]),
      1.3,
      90,
    );
  },
};
