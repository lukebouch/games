// A toy that rings, chimes or plays: a piano left out in the rain.
import { both, BRASS, CREAM, drum, INK, LEAF, PARTY, PINK, RED, sway, WHITE } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Hold, Kind } from '../../toy.ts';
import { crotchet } from './notes.ts';

/** Eight stretches of the keyboard, and then the back. */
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
      fx.play(sounds.key(s.on), 1, 80);
    } else {
      fx.play(sounds.wood, 0.7);
      for (const i of [-3, 0, 1]) fx.play(sounds.key(i), 0.5, 80);
    }
  },
};
