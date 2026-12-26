// A bigger toy, worth a walk and heard or seen from a long way off: six great skittles.
import { TICK } from '../../../../../shared/protocol.ts';
import { BOARD, both, drum, ease, hash, INK, PARTY, RED, WHITE, WOOD } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import { GONE, type Hold, type Kind, out } from '../../toy.ts';
import { GOOD, SMALL } from './loot.ts';

/** Where each stands. */
const PINS = [
  [0, 1],
  [-0.45, 0.35],
  [0.45, 0.35],
  [-0.9, -0.3],
  [0, -0.3],
  [0.9, -0.3],
] as const;

/** `n` has a bit for each pin that is down: all of them. */
const DOWN = 2 ** PINS.length - 1;
/** Seconds from the first until they all stand up again, and within which all must go for it to be a strike. */
const STAND = 7;
const AT_ONCE = 3.5;
/** What `on` is after a strike, and as they stand up again. */
const STRIKE = 20;
const AGAIN = 21;

/** Six great pins. All of them in one go takes something that goes off among them, or a very quick hand. */
export const skittles: Kind = {
  name: 'skittles',
  big: true,
  where: [
    { n: 2, at: ['Boardwalk Park', 'Dry Gulch', 'Stilt Town', 'Granite Valley', 'Maple Mill'], room: 1.6, tall: 1.6 },
  ],
  holds: t => PINS.map(([x, z], i): Hold => ((t.n >> i) & 1 ? GONE : [x, 0.62, z, 0.4, 1.24, 0.4])),
  rest: 0,
  size: 1.9,
  shade: 0,
  seen: 80,
  clean: true,
  does(t, _, on, w) {
    if (!t.n) t.mind[0] = w.host.ticks + STAND / TICK;
    t.n |= 1 << on;
    if (t.n === DOWN && w.host.ticks - (t.mind[0] - STAND / TICK) < AT_ONCE / TICK) {
      t.on = STRIKE;
      w.pay(t, ...(t.gave++ ? [w.pick(SMALL)] : [w.pick(GOOD), 'grenades' as const]));
    }
  },
  /** Everything a blast reaches goes over at once. */
  booms(t, by, at, reach, w) {
    let any = false;
    PINS.forEach(([x, z], i) => {
      const p = out(t, x, 0.6, z);
      if (!((t.n >> i) & 1) && Math.hypot(p.x - at[0], p.z - at[2]) < reach) {
        any = true;
        w.splat(by, t, i);
      }
    });
    return any;
  },
  turn(t, w) {
    if (t.n && w.host.ticks > t.mind[0]) {
      t.n = 0;
      t.on = AGAIN;
      t.t = w.host.ticks;
      w.tell(t);
    }
  },
  look(r, s) {
    r.up(2.9, 0.05, 2.5, BOARD, 0, 0, 0.2);
    for (let i = 0; i < 6; i++) r.up(0.03, 0.055, 2.5, WOOD, (i - 2.5) * 0.48, 0, 0.2);
    for (const x of both) r.up(0.12, 0.14, 2.5, RED, x * 1.45, 0, 0.2);
    PINS.forEach(([x, z], i) => {
      const down = (s.n >> i) & 1;
      const a = s.since(i);
      const fell = down ? Math.min(1, a * 3.4) ** 2 : 0;
      const back = s.on === AGAIN ? 1 - ease(s.age, 0.5, i * 0.06) : 0;
      const h = back > 0 ? back * 1.6 : 0;
      const turn = (hash(i, 2) - 0.5) * 1.6;
      r.push()
        .move(x, 0.05 + (down ? Math.sin(Math.min(1, a * 1.4) * Math.PI) * 0.25 : h), z)
        .ry(turn)
        .rx(-fell * 1.5);
      drum(r, 0.13, 0.12, WHITE);
      drum(r, 0.19, 0.4, WHITE, 0.12);
      drum(r, 0.15, 0.14, WHITE, 0.52);
      drum(r, 0.1, 0.2, WHITE, 0.66);
      drum(r, 0.105, 0.06, RED, 0.7);
      drum(r, 0.105, 0.05, RED, 0.8);
      drum(r, 0.14, 0.26, WHITE, 0.86);
      drum(r, 0.09, 0.07, WHITE, 1.12);
      for (const e of both) r.box(0.035, 0.05, 0.02, INK, e * 0.05, 1.02, 0.13);
      r.box(0.07, 0.02, 0.02, INK, 0, 0.94, 0.13).pop();
    });
  },
  hear(s, fx) {
    if (s.on === STRIKE) {
      fx.play(sounds.after([0, sounds.crash], [0.35, sounds.fanfare(true)]), 1.5, 140);
      for (let i = 0; i < 6; i++) fx.burst(0, 0.8, 0, PARTY[i], 9, 1.8);
    } else if (s.on === AGAIN) fx.play(sounds.winding(0.5), 0.6, 40);
    else fx.play(sounds.after([0, sounds.wood], [0.22, sounds.wood], [0.3, sounds.tick]), 0.9, 60);
  },
};
