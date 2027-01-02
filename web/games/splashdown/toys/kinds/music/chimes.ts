// A toy that rings, chimes or plays: wind chimes with a tune to find.
import type { Rig } from '../../../../../kit/three/rig.ts';
import { BOARD, both, CREAM, during, INK, LEAF, ORANGE, STONE, sway, TAU, WHITE, WOOD, YELLOW } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Hold, Kind, Look } from '../../toy.ts';
import { crotchet, NOTES } from './notes.ts';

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
      w.pay(
        t,
        w.pick(['boots', 'climbers', 'radar', 'hook', 'jets', 'sniper', 'sentry'] as const),
        'smock',
        'grenades',
      ),
    );
  },
  look(r, s) {
    hung(r, s);
    if (s.is) bird(r, s);
  },
  hear(s, fx) {
    if (s.on < 20) {
      fx.play(sounds.chime(s.on), 1.1, 90);
      return;
    }
    fx.play(
      sounds.after(
        [0, sounds.chime(tuneOf(s.is)[TUNE - 1])],
        [0.5, sounds.fanfare(true)],
        [0.6, sounds.chirp(7)],
        [0.8, sounds.chirp(9)],
      ),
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
      if (during(at - i * BEAT, 0, dt)) fx.play(sounds.chirp(n), 1.5);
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
function hung(r: Rig, s: Look) {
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
