// A toy that belongs in gardens, farms and little towns: a face whose eyes follow you.
import { both, clamp, CREAM, GOLD, INK, MOSS, RED, STONE, sway, TEAL } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';

/** Its eyes follow whoever is nearest, and it says so when it is splatted. */
export const face: Kind = {
  name: 'stone face',
  where: [
    {
      n: 3,
      at: ['Lost Temple', 'Red Canyon', 'Fern Gorge', 'Giant Grove', 'Smugglers’ Cove'],
      room: 0.95,
      tall: 2.6,
      ways: 3,
    },
  ],
  holds: [[0, 1.2, 0, 1.4, 2.4, 1.2]],
  solid: [
    [-0.25, 0, 0.5, 2.4],
    [0.25, 0, 0.5, 2.4],
  ],
  rest: 1.6,
  size: 1.2,
  shade: 2.1,
  gives: { odds: 0.5, from: 3, of: ['paint', 'grenades', 'scuba', 'hook'] },
  turn(t, w) {
    if (w.host.ticks % 30 >= 10) return;
    const p = w.nearest(t, 40);
    const id = p?.id ?? 0;
    if (id !== t.on) {
      t.on = id;
      w.tell(t);
    }
  },
  does(t, by) {
    t.n++;
    t.on = by.id;
  },
  look(r, s) {
    const a = STONE;
    const b = '#8b9084';
    const d = '#6f7468';
    const talk = s.age < 1.5 ? Math.abs(Math.sin(s.age * 13)) : 0;
    const cross = s.age < 2.4 ? 1 : 0;
    r.push().rz(sway(s.age, 6, 5) * 0.02);
    r.up(1.3, 0.3, 1.1, d)
      .up(1.16, 0.75, 0.94, a, 0, 0.2, 0)
      .up(1.24, 1, 1, a, 0, 0.9, 0)
      .up(1.34, 0.26, 1.08, b, 0, 1.84, 0)
      .up(1.1, 0.24, 0.9, a, 0, 2.1, 0);
    for (let i = 0; i < 5; i++) r.box(0.16, 0.12, 0.05, b, (i - 2) * 0.26, 1.97, 0.55);
    // Brow, nose, ears, and lips that move.
    r.push().move(0, 1.68 - cross * 0.05, 0.52);
    for (const x of both)
      r.push()
        .move(x * 0.3, 0, 0)
        .rz(x * cross * 0.35)
        .box(0.5, 0.16, 0.24, b)
        .pop();
    r.pop();
    r.up(0.28, 0.62, 0.3, a, 0, 1.04, 0.56).up(0.38, 0.16, 0.3, b, 0, 1, 0.58);
    for (const x of both) r.up(0.16, 0.6, 0.34, b, x * 0.68, 1.06, 0).box(0.1, 0.16, 0.36, GOLD, x * 0.69, 0.98, 0);
    r.box(0.66, 0.1, 0.16, b, 0, 0.8, 0.54)
      .box(0.6, 0.12 + talk * 0.12, 0.06, INK, 0, 0.7 - talk * 0.05, 0.48)
      .box(0.62, 0.12, 0.18, b, 0, 0.6 - talk * 0.14, 0.54);
    const p = s.who(s.on);
    const dx = p ? p.x : 0;
    const dz = p ? p.z : 9;
    const l = Math.hypot(dx, dz) || 1;
    const look = dz > -1 ? clamp(dx / l, -0.9, 0.9) : 0;
    const up = clamp((p ? p.y + 1 - 1.5 : 0) / l, -0.6, 0.6);
    for (const x of both) {
      r.box(0.36, 0.24, 0.06, INK, x * 0.3, 1.48, 0.49).box(0.3, 0.19, 0.04, CREAM, x * 0.3, 1.48, 0.515);
      s.lit(true).box(0.12, 0.15, 0.03, cross ? RED : TEAL, x * 0.3 + look * 0.1, 1.48 + up * 0.05, 0.54);
      s.lit(false);
    }
    r.box(0.6, 0.05, 0.3, MOSS, -0.2, 2.36, 0.1)
      .box(0.2, 0.26, 0.06, MOSS, -0.5, 1.85, 0.54)
      .box(0.3, 0.12, 0.5, MOSS, 0.5, 0.28, 0.2)
      .pop();
  },
  hear(s, fx) {
    fx.play(sounds.after([0, sounds.stone], [0.15, sounds.grumble]), 1.2, 60);
    fx.burst(0, 1.2, 0.7, STONE, 6, 0.6);
  },
};
