// The pictures of how to play that show how it ends.
import { C } from '../../../engine/look.ts';
import { lerp } from '../../../kit/math.ts';
import { GLEAM, WATER } from '../arms/soakers.ts';
import { plane } from '../models.ts';
import { BLUE, RED, W, hut, lawn, man, pic, tree } from './scene.ts';

/** One more hit and the last of the others is soaked through, and there is dancing as the plane goes over. */
const last = (alone: boolean) =>
  pic(4.5, 2.6, (k, s, t) => {
    const hit = t > 1;
    const up = (i: number) => (t > 1.6 ? Math.abs(Math.sin((t + i * 0.23) * 6)) * 0.55 : 0);
    s.look(-1, 2.2, 7, 0.4, 1.75, -1, 48);
    lawn(s);
    s.paint();
    plane(
      s.rig
        .reset()
        .move(52 - t * 3, 17, -90)
        .ry(1.2),
      t,
      1,
    );
    s.paint();
    hut(s, -8.5, 0, -10, C.yellow);
    tree(s, -14, 0, -13, 1.4);
    s.paint();
    if (t < 2.4) man(s, [3, 0, -3.4], 0.7, { c: RED, team: -1, ...(hit ? { out: t - 1 } : {}) });
    if (t > 0.75 && !hit) {
      const u = (t - 0.75) / 0.25;
      for (let i = 0; i < 6; i++) {
        const q = u - i * 0.07;
        if (q > 0)
          s.rig.reset().box(0.15, 0.13, 0.15, i % 3 ? WATER : GLEAM, lerp(-0.6, 2.9, q), 1.2, lerp(-0.4, -3.2, q));
      }
    }
    s.paint();
    const won = t > 1.6;
    for (const [i, x, z] of alone
      ? ([[0, -0.8, 0.2]] as const)
      : ([
          [2, -2.9, -1.2],
          [1, 1, -1.4],
          [0, -0.9, 0.2],
        ] as const))
      man(s, [x, up(i), z], won ? Math.PI + 0.25 : -0.85, {
        c: BLUE,
        team: -1,
        bare: won,
        kick: i ? 0 : t > 0.75 && t < 0.9 ? 1 : 0,
      });
    s.paint();
    if (won) {
      for (let i = 0; i < 26; i++) {
        const u = (t - 1.6 + i * 0.13) % 1.8;
        k.box((i * 137) % W, u * 340 - 30, 13, 13, [RED, C.yellow, BLUE, '#12b5b0', '#ff8a1f'][i % 5]);
      }
    }
    if (won) k.tag(alone ? 'Last one in!' : 'Last side in!', 400, 70, { size: 6, color: C.yellow });
  });
/** For everyone on their own, and for sides. */
export const SOLE = last(true);
export const SIDE = last(false);
