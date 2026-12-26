// A secret, noticed first and worked out second: the wishing well.
import { TICK } from '../../../../../shared/protocol.ts';
import type { Kind as Find } from '../../../gear.ts';
import { ease, GOLD, hash, TAU, WHITE } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';
import { GOOD } from '../big/loot.ts';

/** Seconds until it grants another wish. */
const DRY = 60;
/** What `on` is as it does. */
const GRANTS = 20;
const COIN: readonly Find[] = ['paint', 'grenades'];

export const well: Kind = {
  name: 'wishing well',
  big: true,
  where: [{ n: 9, on: 'castle-well', off: [0, 0.68, 0], room: 0, tall: 0 }],
  holds: [[0, 0.05, 0, 1.5, 0.3, 1.5]],
  rest: 0.5,
  size: 1.6,
  tall: 3,
  shade: 0,
  seen: 70,
  clean: true,
  does(t, _, __, w) {
    t.n++;
    if (t.n % 6 === 0 && t.n < 20) w.later(0.6, () => w.pay(t, w.pick(COIN)));
  },
  /** Paint only plops. What it takes is something that goes off. */
  booms(t, by, at, reach, w) {
    if (
      Math.hypot(t.x - at[0], t.z - at[2]) > 2 ||
      Math.abs(t.y - at[1]) > Math.min(3, reach) ||
      t.mind[0] > w.host.ticks
    )
      return false;
    t.mind[0] = w.host.ticks + DRY / TICK;
    t.t = w.host.ticks;
    t.by = by.id;
    t.on = GRANTS;
    w.later(0.8, () => w.pay(t, ...(t.gave++ ? COIN : [w.pick(GOOD), w.pick(GOOD), 'grenades' as const])));
    w.learnt(by, 'well');
    return true;
  },
  look(r, s) {
    // Pennies at the bottom, winking.
    for (let i = 0; i < 9; i++) {
      const g = Math.sin(s.now * 1.4 + i * 2.1) > 0.6;
      s.lit(g).box(0.09, 0.012, 0.09, g ? '#fff3b0' : GOLD, (hash(i) - 0.5) * 1.1, 0.005, (hash(i, 1) - 0.5) * 1.1);
    }
    s.lit(false);
    const p = s.since(0);
    if (p < 1.6) {
      for (const late of [0, 0.3]) {
        const q = (p - late) * 0.5;
        const z = 0.06 * (1 - p / 1.6);
        if (q > 0 && q < 0.7) {
          for (let i = 0; i < 10; i++) {
            const a = (i * TAU) / 10;
            r.box(z * 2, 0.02, z * 2, WHITE, Math.cos(a) * q, 0.03, Math.sin(a) * q);
          }
        }
      }
    }
    const a = s.since(GRANTS);
    if (a < 3) {
      s.lit(true);
      const h = 7 * Math.min(1, a * 3) * (1 - ease(a, 1.4, 1.4));
      for (let i = 0; i < 34; i++) {
        const f = (hash(i) + a * 1.6) % 1;
        const q = 0.2 + f * f * 1.1;
        const o = i * 2.4;
        const z = (0.2 + hash(i, 2) * 0.24) * (1 - ease(a, 1, 1.9));
        r.box(z, z * 1.8, z, i % 4 ? '#8fdcf6' : WHITE, Math.cos(o) * q, f * h, Math.sin(o) * q);
      }
      s.lit(false);
    }
  },
  hear(s, fx) {
    if (s.on === GRANTS) {
      fx.play(sounds.after([0, sounds.deluge], [0.5, sounds.patter(16, 1700)], [0.9, sounds.fanfare()]), 1.6, 190);
      for (let i = 0; i < 4; i++) fx.wet(i - 1.5, 0, 1.4, 0.8);
    } else {
      fx.play(sounds.after([0, sounds.tub(3)], [0.5, sounds.ding(8)]), 0.8);
      fx.wet(0, 0, 0, 0.3);
    }
  },
};
