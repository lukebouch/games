// A toy that belongs at a fair, by a road or out at sea: the gumball machine.
import { ball, BLUE, drum, ease, GLASS, hash, hop, PARTY, PURPLE, RED, STEEL, sway, TAU, WET } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';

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
      sounds.after(
        [0, sounds.winding(0.4)],
        [0.2, sounds.patter(9, 700)],
        [0.45, sounds.pop],
        [0.63, sounds.pop],
        [0.81, sounds.pop],
      ),
      0.8,
      45,
    );
    fx.burst(0, 1.2, 0, WET, 4, 0.5);
  },
};
