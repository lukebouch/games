// A toy that belongs in gardens, farms and little towns: phones that ring each other.
import { both, TAU, YELLOW } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';

/** Phones that are part of the island. Splat one and another, somewhere else, rings. */
const RINGS = 9;

export const phone: Kind = {
  name: 'phone box',
  where: [{ n: 9, on: 'phone-box', room: 0, tall: 0 }],
  holds: [[0, 1.2, 0, 1.15, 2.4, 1.15]],
  rest: 1.5,
  shade: 0,
  seen: 90,
  does(t, _, on, w) {
    // Answered, if this is the one ringing: the caller is as surprised as anybody.
    if (t.mind[0] && w.host.ticks < t.mind[0]) {
      t.mind[0] = 0;
      t.n = 2;
      t.on = on;
      w.pay(t, w.pick(['grenades', 'paint', 'radar', 'hook'] as const));
      return;
    }
    t.n = 0;
    const others = w.toys.filter(o => o.k === t.k && o !== t);
    if (!others.length) return;
    const o = w.pick(others);
    w.later(1.2, () => {
      o.mind[0] = w.host.ticks + RINGS * 60;
      o.n = 1;
      o.on = on;
      o.by = t.by;
      o.t = w.host.ticks;
      w.tell(o);
    });
  },
  look(r, s) {
    if (s.n === 1 && s.age < RINGS) {
      const k = Math.sin(s.age * 60) * 0.05;
      const on = Math.floor(s.age * 6) & 1;
      s.lit(true);
      for (const a of [0, 1, 2, 3]) {
        r.push()
          .ry((a * TAU) / 4)
          .move(k, 2.55, 0.6);
        if (on) {
          for (const x of both)
            r.push()
              .move(x * 0.42, 0.1, 0)
              .rz(-x * 0.7)
              .box(0.06, 0.26, 0.05, YELLOW)
              .pop();
        }
        r.box(0.4, 0.07, 0.05, YELLOW, 0, 0.12, 0)
          .box(0.14, 0.1, 0.05, YELLOW, 0, 0.05, 0)
          .box(0.09, 0.12, 0.05, YELLOW, -0.18, 0.05, 0)
          .box(0.09, 0.12, 0.05, YELLOW, 0.18, 0.05, 0)
          .pop();
      }
      s.lit(false);
    }
  },
  hear(s, fx) {
    if (s.n === 1)
      fx.play(
        sounds.after(
          [0, sounds.ringing],
          [1.5, sounds.ringing],
          [3, sounds.ringing],
          [4.5, sounds.ringing],
          [6, sounds.ringing],
          [7.5, sounds.ringing],
        ),
        1.3,
        120,
      );
    else if (s.n === 2) fx.play(sounds.after([0, sounds.clunk], [0.3, sounds.gibber], [1.3, sounds.gibber]), 0.9, 40);
    else
      fx.play(
        sounds.after(
          [0, sounds.clunk],
          [0.25, sounds.tick],
          [0.4, sounds.tick],
          [0.55, sounds.tick],
          [0.9, sounds.ringing],
        ),
        0.6,
        35,
      );
  },
};
