// A bigger toy, worth a walk and heard or seen from a long way off: the water tower.
import type { Rig } from '../../../../../kit/three/rig.ts';
import { TICK } from '../../../../../shared/protocol.ts';
import { disc, during, ease, hash, INK, IRON, spring, TAU, WHITE } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind, Look } from '../../toy.ts';
import { knock } from './loot.ts';

/** Splats until the bottom drops out, seconds until it is full again, and seconds that it pours for. */
const BURSTS = 4;
const REFILL = 75;
const POURS = 4;
/** How long its legs are where the island doesn't say, in metres. */
const LEGS = 2.3;
const WATER = '#a8e6f8';

/** How high up its tank is. The toy itself is on the ground, where the water ends up and whoever is under it stands. */
const tankAt = (is: number) => is / 10 || LEGS;

/** A target on each side, and a gauge up two of them. There is a ladder up the middle of one. */
function sides(r: Rig, left: number) {
  for (let i = 0; i < 4; i++) {
    r.push().ry((i * TAU) / 4);
    r.push().move(-0.58, 1.5, 1.53);
    disc(r, 0.36, 0.05, WHITE);
    disc(r, 0.24, 0.07, '#4fc3f0');
    disc(r, 0.1, 0.09, WHITE);
    r.pop();
    if (i % 2 === 0) {
      r.box(0.26, 2.3, 0.06, INK, 0.6, 1.5, 1.53);
      r.box(0.15, 2.1 * left, 0.08, '#4fc3f0', 0.6, 0.45 + 1.05 * left, 1.54);
      for (let k = 0; k < 5; k++) r.box(0.32, 0.03, 0.08, WHITE, 0.6, 0.5 + k * 0.5, 1.54);
    }
    r.pop();
  }
}
/** One for each splat, down to the ground `h` metres below, until the bottom drops out. */
function leaks(r: Rig, s: Look, h: number) {
  const dry = s.n >= BURSTS;
  if (dry && s.age >= 0.7) return;
  for (let i = 0; i < (dry ? 3 : s.n); i++) {
    const a = i * 2.1 + 0.6;
    for (let j = 0; j < 12; j++) {
      const f = (j / 12 + s.now * 1.5) % 1;
      const d = 1.6 + f * 1.3;
      const q = 0.13 + f * 0.05;
      r.box(q, q * 1.5, q, j % 3 ? WATER : WHITE, Math.sin(a) * d, 1.1 - f * f * (1.1 + h), Math.cos(a) * d);
    }
  }
}
/** All of it at once, and up again off the ground. */
function pour(r: Rig, age: number, h: number) {
  const k = Math.min(1, (age - 0.35) * 4) * (1 - ease(age, 1.2, POURS - 0.6));
  for (let i = 0; i < 40; i++) {
    const f = (hash(i) + age * 1.7) % 1;
    const a = i * 2.4;
    const d = hash(i, 1) * 1.1 + f * f * 0.5;
    const q = (0.35 + hash(i, 2) * 0.4) * k;
    r.box(q, q * 2.2, q, i % 4 ? '#8fdcf6' : WHITE, Math.cos(a) * d, -f * f * h, Math.sin(a) * d);
  }
  for (let i = 0; i < 34; i++) {
    const f = (hash(i, 5) + age * 1.1) % 1;
    const a = i * 2.4 + 0.3;
    const d = 1 + f * 4;
    const q = 0.34 * (1 - f * 0.6) * k;
    r.box(q, q, q, i % 3 ? WATER : WHITE, Math.cos(a) * d, 0.05 - h + Math.sin(f * Math.PI) * 1.1, Math.sin(a) * d);
  }
}
/** What is left of it on the ground, until that has dried. */
function puddle(r: Rig, age: number, h: number) {
  const q = 4.6 * Math.min(1, age - 0.6) * (1 - ease(age, 14, 11));
  for (let i = 0; i < 9; i++) {
    const a = (i * TAU) / 8;
    const d = i === 8 ? 0 : q * 0.6;
    r.box(q * 0.8, 0.014, q * 0.8, '#7fcde6', Math.cos(a) * d, 0.02 - h + i * 0.001, Math.sin(a) * d);
  }
}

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
    r.push().move(0, h, 0);
    sides(r, dry ? 1 - ease(s.age, 2.4, 0.3) : 1 - s.n * 0.05);
    s.lit(true);
    leaks(r, s, h);
    if (dry && during(s.age, 0.35, POURS + 0.6)) pour(r, s.age, h);
    s.lit(false);
    if (dry && s.age > 0.6 && s.age < 26) puddle(r, s.age, h);
    const flap = dry ? Math.min(1.7, spring(s.age, 1.6, 2, 0.3) * 1.5) * (1 - ease(s.age, 2, REFILL - 3)) : 0;
    r.push().move(-0.7, -0.14, 0).rz(-flap).box(1.4, 0.08, 1.4, IRON, 0.7, 0, 0).pop().pop();
  },
  hear(s, fx) {
    if (s.n >= BURSTS) fx.play(sounds.after([0, sounds.creak], [0.35, sounds.deluge]), 1.7, 160);
    else fx.play(sounds.after([0, sounds.tin], [0.05, sounds.gush(1.2, 0.5)]), 1, 70);
  },
  runs(s, fx) {
    if (s.n >= BURSTS && during(s.age, 0.8, POURS))
      fx.wet((hash(Math.floor(s.age * 30)) - 0.5) * 4, 0.05, (hash(Math.floor(s.age * 30), 1) - 0.5) * 4, 0.8);
  },
};
