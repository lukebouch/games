// A secret, noticed first and worked out second: a message in a bottle.
import type { Player } from '../../../fight/players.ts';
import { drum, hash, RED } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind, Toy, Works } from '../../toy.ts';
import { DIGS, treasure } from './treasure.ts';

/**
 * The map goes to whoever picks the bottle up or breaks it: a cross on their own map, over something nobody has dug up
 * yet.
 */
function readIt(t: Toy, p: Player, w: Works) {
  const left = w.toys.filter(o => o.k === treasure && o.n < DIGS);
  const to = left.length ? left[(t.i + t.is) % left.length] : null;
  t.n = 1;
  t.by = p.id;
  t.t = w.host.ticks;
  if (to) w.cross(p, to);
  else w.pay(t, 'paint');
}

export const bottle: Kind = {
  name: 'bottle',
  big: true,
  where: [
    {
      n: 3,
      at: ['Stilt Town', 'Smugglers’ Cove', 'Lighthouse Point', 'Sea Fort', 'Boardwalk Park', 'Granite Valley'],
      room: 0.4,
      tall: 0.8,
      ground: ['sand'],
      ways: 6,
    },
  ],
  holds: t => (t.n ? [] : [[0, 0.25, 0, 0.7, 0.6, 0.6]]),
  size: 0.7,
  shade: 0.5,
  seen: 80,
  clean: true,
  does(t, by, _, w) {
    if (!t.n) readIt(t, by, w);
  },
  /** Walking into it is enough. */
  turn(t, w) {
    if (t.n) return;
    const p = w.nearest(t, 1.2);
    if (p) {
      readIt(t, p, w);
      w.tell(t);
    }
  },
  look(r, s) {
    if (s.n) {
      for (let i = 0; i < 6; i++)
        r.push()
          .move((hash(i, s.i) - 0.5) * 0.6, 0.02, (hash(i, 1) - 0.5) * 0.6)
          .ry(i * 2)
          .box(0.1, 0.03, 0.06, '#8fd0a0')
          .pop();
      return;
    }
    r.up(0.8, 0.05, 0.7, '#e6cb8e', 0, 0, 0).up(0.5, 0.05, 0.5, '#f0d9a0', -0.1, 0.05, 0);
    r.push()
      .move(-0.06, 0.12, 0)
      .rz(-0.95 + Math.sin(s.now * 1.3) * 0.03);
    drum(r, 0.17, 0.4, '#6fc48a', -0.05);
    drum(r, 0.13, 0.08, '#8fd8a4', 0.34);
    drum(r, 0.07, 0.16, '#6fc48a', 0.42);
    drum(r, 0.08, 0.05, '#8fd8a4', 0.52);
    drum(r, 0.055, 0.1, '#b98352', 0.57);
    r.up(0.02, 0.34, 0.2, '#fff3d0', 0.165, -0.02, 0).box(0.03, 0.06, 0.21, RED, 0.17, 0.14, 0).pop();
    // The sun catches it every so often.
    const g = (s.clock * 0.45 + s.i * 0.37) % 1;
    if (g < 0.22) {
      const k = Math.sin((g / 0.22) * Math.PI) * 0.6;
      s.lit(true)
        .push()
        .move(0.12, 0.42, 0.2)
        .rz(g * 5)
        .box(k, 0.045 * k, 0.045, '#ffffff')
        .box(0.045 * k, k, 0.045, '#ffffff')
        .pop();
      s.lit(false);
    }
  },
  hear: (_, fx) => {
    fx.play(sounds.after([0, sounds.ding(4)], [0.05, sounds.patter(5, 1900)], [0.3, sounds.rustle]), 1, 40);
    fx.burst(0, 0.3, 0, '#8fd0a0', 8, 0.6);
  },
};
