// A bigger toy, worth a walk and heard or seen from a long way off: the dish on the radio mast.
import { drum, IRON, RED, TAU, WHITE } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';

/** Seconds that everyone shows on the map of whoever set it going, and then until it can be again. */
const SWEEP = 8;
const WARMS = 50;
/** How many panels there are in each ring of it, and what each ring from the middle out is painted. */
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
    fx.play(sounds.after([0, sounds.clunk], [0.25, sounds.ping], [3.9, sounds.ping]), 1.5, 240);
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
