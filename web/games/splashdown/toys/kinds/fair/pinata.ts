// A toy that belongs at a fair, by a road or out at sea: the pinata.
import type { Rig } from '../../../../../kit/three/rig.ts';
import { both, CREAM, ease, hash, INK, PARTY, PINK, PURPLE, sway, TAU, WHITE, YELLOW } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind, Look } from '../../toy.ts';

/** Splats before it bursts. */
const TOUGH = 5;

/** How far from the branch its swing comes about. */
const swing = (r: Rig, rope: number, age: number, now: number, x: number) =>
  r
    .move(0, rope, 0)
    .rx(sway(age, 0.55, 0.4) * 0.9 + Math.sin(now * 0.9 + x) * 0.05)
    .rz(sway(age, 0.55, 0.4) * 0.3 + Math.sin(now * 0.7 + x) * 0.04)
    .move(0, -rope, 0);

/** A block of it by its middle, in rows of torn paper from colour `from` on. */
function paper(r: Rig, w: number, h: number, d: number, x: number, y: number, z: number, from = 0) {
  const n = Math.max(2, Math.round(h / 0.09));
  for (let i = 0; i < n; i++) {
    const frill = (i & 1) * 0.02;
    r.box(w + frill, h / n + 0.006, d + frill, PARTY[(i + from) % 5], x, y - h / 2 + ((i + 0.5) * h) / n, z);
  }
}
/** The worse for every splat, and sent spinning by it. */
function donkey(r: Rig, s: Look) {
  const spun = s.age < 9 ? (1 - Math.exp(-s.age)) * 7 * (s.n & 1 ? 1 : -1) : 0;
  r.push()
    .ry(s.now * 0.25 + spun)
    .rz((s.n / TOUGH) * 0.15);
  paper(r, 0.36, 0.4, 0.68, 0, 0.12, 0);
  for (const x of both) {
    for (const z of both) paper(r, 0.13, 0.32, 0.14, x * 0.11, -0.2, z * 0.24, 2);
  }
  r.push().move(0, 0.42, 0.34).rx(0.35);
  paper(r, 0.2, 0.4, 0.2, 0, 0.04, 0, 1);
  r.move(0, 0.24, 0.1);
  paper(r, 0.22, 0.24, 0.36, 0, 0, 0.04, 3);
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
  // A tear for each splat.
  for (let i = 0; i < s.n; i++)
    r.push()
      .move((i & 1 ? 1 : -1) * 0.2, 0.05 + hash(i) * 0.2, (hash(i, 2) - 0.5) * 0.5)
      .rz(i)
      .box(0.05, 0.2, 0.12, CREAM)
      .pop();
  r.pop();
}
/** All over the ground, until they are gone. */
function sweets(r: Rig, age: number) {
  for (let i = 0; i < 34; i++) {
    const a = hash(i, 1) * TAU;
    const v = 0.5 + hash(i, 2) * 1.7;
    const down = 0.55 + hash(i, 3) * 0.2;
    const t = Math.min(age, down);
    const y = age > down ? -1.88 : 0.2 + t * 1.2 - (1.2 * t * t) / down - 2.08 * (t / down) ** 2;
    const k = 1 - ease(age, 1, 12.5 + hash(i) * 0.4);
    r.push()
      .move(((Math.cos(a) * v * t) / down) * 0.9, y, ((Math.sin(a) * v * t) / down) * 0.9)
      .ry(i)
      .rx(age < down ? age * 12 : 0)
      .box(0.1 * k, 0.07 * k, 0.07 * k, PARTY[i % 8])
      .box(0.16 * k, 0.03 * k, 0.05 * k, WHITE)
      .pop();
  }
}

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
        w.pick(['paint', 'climbers', 'radar', 'hook'] as const),
      );
  },
  look(r, s) {
    const rope = s.is / 10;
    const burst = s.n >= TOUGH;
    r.push();
    swing(r, rope, s.age, s.now, s.i);
    // What is left hanging of it once it has burst is a little shorter.
    r.box(0.035, rope - (burst ? 0.6 : 0.35), 0.035, '#d9c08a', 0, (rope + 0.35 + (burst ? 0.6 : 0)) / 2, 0);
    if (!burst) donkey(r, s);
    r.pop();
    if (burst && s.age < 14) sweets(r, s.age);
  },
  hear(s, fx) {
    const end = s.n >= TOUGH;
    fx.play(
      end
        ? sounds.after([0, sounds.pop], [0.03, sounds.crash], [0.1, sounds.patter(22)], [0.35, sounds.fanfare(true)])
        : sounds.after([0, sounds.thud], [0, sounds.rustle]),
      end ? 1.3 : 0.9,
      end ? 100 : 50,
    );
    for (let i = 0; i < (end ? 8 : 2); i++) fx.burst(0, 0.1, 0, PARTY[(i + s.n) % 8], end ? 9 : 5, end ? 2.4 : 1.2);
  },
};
