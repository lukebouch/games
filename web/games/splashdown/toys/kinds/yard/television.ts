// A toy that belongs in gardens, farms and little towns: a telly on a crate.
import type { Sound } from '../../../../../engine/sounds.ts';
import type { Rig } from '../../../../../kit/three/rig.ts';
import {
  ball,
  BLUE,
  BOARD,
  both,
  BRASS,
  DARK,
  GREEN,
  hash,
  INK,
  picture,
  PINK,
  RED,
  STEEL,
  sway,
  WHITE,
  WOOD,
  YELLOW,
} from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind, Look } from '../../toy.ts';

/** What the pictures on it are made of. */
const SNOW = ['#e8ecf0', '#8f98a4', '#4a5260', '#c0c8d0'] as const;
const BARS = [WHITE, YELLOW, '#3fd0d0', GREEN, PINK, RED, BLUE] as const;
const ALIEN = ['...ww...', '..wwww..', '.wbwwbw.', '.wwwwww.', '..w..w..', '.w....w.'] as const;
const ALIEN_COLOURS = { w: '#8ff0a0', b: INK } as const;
/** Seconds of snow between one channel and the next. */
const TUNING = 0.4;

const nothing = (r: Rig, now: number) => {
  const f = now ? Math.floor(now * 14) : 3;
  for (let j = 0; j < 7; j++) {
    for (let i = 0; i < 6; i++)
      r.box(0.1, 0.0715, 0.01, SNOW[Math.floor(hash(i + j * 6, f) * 4)], (i - 2.5) * 0.1, (j - 3) * 0.0715, 0);
  }
};
const colourBars = (r: Rig) => {
  BARS.forEach((c, i) => {
    r.box(0.086, 0.5, 0.01, c, (i - 3) * 0.086, 0, 0);
  });
  r.box(0.6, 0.1, 0.02, INK, 0, -0.17, 0);
};
const ballGame = (r: Rig, now: number) => {
  r.box(0.6, 0.5, 0.01, '#7fd0f0').box(0.6, 0.16, 0.015, GREEN, 0, -0.17, 0);
  const x = Math.sin(now) * 0.18;
  const y = Math.abs(Math.sin(now * 4)) * 0.18;
  r.box(0.12, 0.16, 0.03, RED, x, -0.06 + y, 0).box(0.1, 0.08, 0.035, WHITE, x, 0.02 + y, 0);
};
const sunset = (r: Rig, now: number) => {
  r.box(0.6, 0.5, 0.01, '#f0a83c');
  r.push()
    .rz(now * 0.8)
    .box(0.5, 0.1, 0.012, YELLOW)
    .box(0.1, 0.5, 0.012, YELLOW)
    .pop();
  ball(r, 0.09, RED, 0, 0, 0);
  r.box(0.05, 0.05, 0.12, WHITE, -0.03, 0.03, 0);
};
const alien = (r: Rig, now: number) => {
  r.box(0.6, 0.5, 0.01, '#1d2a4a');
  for (let i = 0; i < 8; i++) r.box(0.02, 0.02, 0.012, WHITE, (hash(i, 1) - 0.5) * 0.55, hash(i, 2) * 0.24, 0);
  picture(r, ALIEN, ALIEN_COLOURS, 0, -0.02 + Math.sin(now * 2) * 0.03, 0.01, 0.045);
};
/** What is on each, and how that sounds. */
const CHANNELS: readonly { look: (r: Rig, now: number) => void; sound: Sound }[] = [
  { look: nothing, sound: sounds.snow(1.4) },
  { look: colourBars, sound: sounds.ding(3) },
  { look: ballGame, sound: sounds.boing },
  { look: sunset, sound: sounds.fanfare() },
  { look: alien, sound: sounds.gibber },
];
const channelOf = ({ is, n }: Look) => CHANNELS[(is + n) % CHANNELS.length];

/** A telly on a crate. One channel in four has something to say. */
export const television: Kind = {
  name: 'old telly',
  where: [
    {
      n: 3,
      at: ['Red Canyon', 'Dry Gulch', 'Smugglers’ Cove', 'Maple Mill', 'Stilt Town', 'Giant Grove', 'Sea Fort'],
      room: 0.65,
      tall: 1.6,
      ways: 5,
    },
  ],
  holds: [[0, 0.78, 0, 1, 0.8, 0.7]],
  solid: [[0, 0, 0.42, 1.1]],
  rest: 0.5,
  size: 1,
  shade: 1.2,
  gives: { odds: 0.35, from: 4, of: ['paint', 'radar', 'grenades'] },
  look(r, s) {
    r.up(0.86, 0.4, 0.62, BOARD);
    for (const y of [0.1, 0.3]) r.box(0.9, 0.08, 0.64, WOOD, 0, y, 0);
    r.push()
      .move(0, 0.4, 0)
      .rz(sway(s.age, 5, 5) * 0.05);
    r.up(0.96, 0.72, 0.6, '#8a5530', 0, 0.04, 0)
      .up(0.7, 0.5, 0.16, '#6b4426', 0, 0.12, -0.34)
      .up(1, 0.05, 0.64, DARK, 0, 0.74, 0)
      .box(0.68, 0.58, 0.03, INK, -0.11, 0.4, 0.3);
    for (const x of both) {
      r.push()
        .move(x * 0.08, 0.78, 0)
        .rz(-x * 0.55)
        .up(0.02, 0.6, 0.02, STEEL)
        .box(0.05, 0.05, 0.05, STEEL, 0, 0.6, 0)
        .pop();
      r.box(0.08, 0.08, 0.05, BRASS, 0.36, x > 0 ? 0.62 : 0.5, 0.31);
    }
    for (let i = 0; i < 4; i++) r.box(0.12, 0.02, 0.02, INK, 0.36, 0.2 + i * 0.05, 0.305);
    s.lit(true).push().move(-0.11, 0.4, 0.325);
    if (!s.n) r.box(0.6, 0.5, 0.01, '#2c3a4c').box(0.04, 0.03, 0.02, '#8fb8d0');
    else if (s.age < TUNING) nothing(r, s.now);
    else channelOf(s).look(r, s.now);
    r.pop();
    s.lit(false).pop();
  },
  hear(s, fx) {
    fx.play(sounds.after([0, sounds.clunk], [0.03, sounds.snow(TUNING)], [0.45, channelOf(s).sound]), 0.8, 40);
  },
};
