// Pictures of how to play: what there is to pick up.
import { C } from '../../../engine/look.ts';
import type { Sketch } from '../../../kit/three/sketch.ts';
import { along, type Kit } from '../../../shared/client/tutorial.ts';
import * as G from '../fight/numbers.ts';
import { NAMES, type Kind } from '../gear.ts';
import { TINTS, floating, smock } from '../models.ts';
import type { Pose } from '../screen/models.ts';
import { BLUE, RED, hut, lawn, man, pic, press, tree } from './scene.ts';

/** A find on its pad, which is flat shapes here, as its boxes run through each other. */
const lying = (k: Kit, s: Sketch, x: number, z: number, kind: Kind, t: number) => {
  for (const [r, y, c] of [
    [0.7, 0, '#cfc6a8'],
    [0.7, 0.1, C.cream],
    [0.57, 0.1, '#20283a'],
    [0.57, 0.22, TINTS[kind]],
  ] as const) {
    k.g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) * Math.PI) / 4;
      const p = s.at(x + Math.sin(a) * r, y, z + Math.cos(a) * r);
      k.g.lineTo(p.x, p.y);
    }
    k.g.closePath();
    k.g.fillStyle = c;
    k.g.fill();
  }
  floating(s.rig.reset().move(x, 0, z), kind, t);
  s.paint();
};
/** Someone walking along a row of finds, one every so often, and what each is called as it is picked up. */
const TIMES = [1.7, 3.4, 5.2] as const;
const SPOTS = [-1.7, 1.4, 4.4] as const;
const gather = (
  s: Sketch,
  k: Kit,
  t: number,
  kinds: readonly [Kind, string][],
  wear: (got: readonly boolean[]) => { pose: Partial<Pose>; smock?: boolean },
) => {
  const p = along(
    t,
    [0, -5.4, 1.4],
    [1.7, -1.7, 0.2],
    [2, -1.7, 0.2],
    [3.4, 1.4, 0.2],
    [3.7, 1.4, 0.2],
    [4.9, 4.2, 0.2],
  );
  const got = TIMES.map(at => t > at);
  s.look(0.5, 3.1, 8.4, 0.4, 0.95, -0.4, 44);
  lawn(s);
  hut(s, -6, 0, -9, RED);
  tree(s, 6.5, 0, -9, 1.3);
  tree(s, -13, 0, -12, 1.6);
  s.paint();
  kinds.forEach(([kind], i) => {
    if (!got[i]) lying(k, s, SPOTS[i], -0.6, kind, t + 2);
  });
  const yaw = -Math.PI / 2 + (p.moving ? 0 : -0.5);
  const { pose, smock: worn } = wear(got);
  man(s, [p.x, 0, p.y + 0.4], yaw, { c: BLUE, team: -1, stride: t * 9, pace: p.moving ? 0.8 : 0, ...pose });
  if (worn)
    smock(
      s.rig
        .reset()
        .move(p.x, 0, p.y + 0.4)
        .ry(yaw),
    );
  s.paint();
  kinds.forEach(([, name], i) => {
    const u = t - TIMES[i];
    if (u > 0 && u < 0.8) {
      const q = s.at(Math.min(4, SPOTS[i]), 2.5, 0);
      k.tag(name, q.x, q.y - u * 30, { size: 4.6 });
    }
  });
};
/** A rifle, a jug of water and a sniper are picked up on the way, and then the rifle is taken in hand again. */
export const loot = pic(7.4, 1.15, (k, s, t) => {
  const back = t > 6.2;
  gather(
    s,
    k,
    t,
    [
      ['rifle', NAMES.rifle],
      ['paint', NAMES.paint],
      ['sniper', NAMES.sniper],
    ],
    got => {
      if (got[2] && !back) return { pose: { gun: G.SNIPER } };
      return { pose: { gun: got[0] ? G.RIFLE : G.PISTOL } };
    },
  );
  if (t > 5.8) press(k, '2', 'LB', NAMES.rifle, back && t < 6.6);
});
/** Rarer things, picked up the same way. */
export const rare = pic(6.2, 1.15, (k, s, t) =>
  gather(
    s,
    k,
    t,
    [
      ['smock', NAMES.smock],
      ['wings', NAMES.wings],
      ['goldRifle', NAMES.goldRifle],
    ],
    got => ({ smock: got[0], pose: { wings: got[1], gun: got[2] ? G.RIFLE : G.PISTOL } }),
  ),
);
