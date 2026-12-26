// A bigger toy, worth a walk and heard or seen from a long way off: the lighthouse lens.
import { TICK } from '../../../../../shared/protocol.ts';
import { both, BRASS, disc, TAU, WHITE } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';

/** Seconds that it is lit, how fast it goes round then, and how far off it still finds someone, in metres. */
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
    fx.play(sounds.after([0, sounds.clunk], [0.3, sounds.foghorn], [6, sounds.foghorn]), 1.7, 420);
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
