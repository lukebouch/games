// The picture of how to play that shows what there is to ride: a bay with a boat, a buggy and a zip line.
import { C } from '../../../engine/look.ts';
import { lerp } from '../../../kit/math.ts';
import type { Sketch } from '../../../kit/three/sketch.ts';
import { ramp } from '../../../shared/client/tutorial.ts';
import { handsOn, craft } from '../fleet/models.ts';
import { gantry, trolley } from '../rides/models.ts';
import { BLUE, GRASS, RED, SAND, SEA, field, hut, man, pic, tree } from './scene.ts';

const LOOK = { gas: 1, speed: 14, on: 1, drop: [0, 0, 0, 0], far: 0, manned: true } as const;
/** Where the line comes down from, and where to. */
const FROM = [13, 9, -20] as const;
const TO = [-13, 3.4, -9] as const;
const WAY = Math.atan2(FROM[0] - TO[0], FROM[2] - TO[2]);
/** A place on it, `u` of the way down. */
const along = (u: number) =>
  [lerp(FROM[0], TO[0], u), lerp(FROM[1], TO[1], u) - 3.2 * u * (1 - u), lerp(FROM[2], TO[2], u)] as const;

/** The far shore, with a hill at one end that the line comes down from and a beach at the other. */
const farShore = (s: Sketch) => {
  field(s, [-90, -60, 90, -17], 0.02, GRASS[0]);
  field(s, [-90, -17, 90, -15], 0.02, SAND);
  [15, 12, 9].forEach((w, i) => {
    s.layer = i;
    s.rig.reset().up(w, 1.6, w * 0.5, GRASS[i & 1], 15.5, i * 1.6, -21);
  });
  s.paint();
  hut(s, -4, 0, -22, C.yellow);
  hut(s, -19, 0, -24, RED);
  tree(s, -11, 0, -21, 1.3);
  tree(s, 2, 0, -24, 1.5);
  tree(s, 6, 0, -21, 1.1);
  tree(s, -25, 0, -21, 1.4);
  s.paint();
};
const line = (s: Sketch) => {
  gantry(s.rig.reset().move(13.4, 4.8, -20.2).ry(WAY));
  s.paint();
  s.layer = 0;
  s.rig.reset().up(6, 0.5, 6, SAND, -14.6, 0, -8.6);
  s.layer = 1;
  s.rig.reset().up(0.5, 3.6, 0.5, '#9a6238', -13.3, 0.4, -8.9);
  s.paint();
  for (let i = 0; i < 16; i++) {
    s.rig.reset().limb(...along(i / 16), ...along((i + 1) / 16), 0.12, '#2b2f40');
  }
  s.paint();
};
/** With its wake behind it. */
const boat = (s: Sketch, t: number) => {
  const x = lerp(-17, 17, ramp(t, 0.2, 5.6));
  const y = 0.35 + Math.sin(t * 5) * 0.06;
  for (let i = 0; i < 9; i++) {
    for (const e of [-1, 1])
      s.rig.reset().up(1.3, 0.05, 0.3, '#eafaff', x - 3 - i * 1.3, 0.03, -4 + e * (0.5 + i * 0.26));
  }
  s.paint();
  man(s, [x + 0.2, y + 0.5, -4], -Math.PI / 2, { c: BLUE, team: -1, sit: true, hands: handsOn('speedboat', 0)! });
  s.rig
    .reset()
    .move(x, y, -4)
    .ry(-Math.PI / 2)
    .rx(0.09);
  craft(s.rig, 'speedboat', { ...LOOK, t, spin: t * 30, steer: 0, n: 0 });
  s.paint();
};
const rider = (s: Sketch, t: number) => {
  const [x, y, z] = along(Math.min(0.97, 0.04 + ramp(t, 0.6, 4.4) * 0.93));
  trolley(s.rig.reset().move(x, y, z).ry(WAY).scale(1.5), t * 20, 0.2, false);
  s.paint();
  const hands = [
    [-0.2, 1.05, -0.05],
    [0.2, 1.05, -0.05],
  ] as const;
  man(s, [x, y - 2.35, z], WAY, { c: RED, team: -1, air: true, hands }, -0.15);
  s.paint();
};
/** The near beach, and a buggy on it the other way. */
const buggy = (s: Sketch, t: number) => {
  field(s, [-80, 3, 80, 40], 0.02, SAND);
  const x = lerp(13, -15, ramp(t, 1.6, 6));
  s.layer = 0;
  for (const e of [-1, 1]) s.flat(x + 1, 5.2 + e * 0.75, 30, 5.5 + e * 0.75, 0.03, '#d9c48a');
  s.paint();
  man(s, [x, 0.55, 5.35], Math.PI / 2, { c: RED, team: -1, sit: true, hands: handsOn('buggy', 0)! });
  s.rig
    .reset()
    .move(x, 0.02 + Math.abs(Math.sin(t * 9)) * 0.05, 5.35)
    .ry(Math.PI / 2);
  craft(s.rig, 'buggy', { ...LOOK, t, spin: t * 14, steer: 0, n: 1 });
  s.paint();
};
/** A speedboat crosses a bay, a buggy goes along the beach, and someone comes down a zip line over them both. */
export const about = pic(6, 2.6, (_, s, t) => {
  s.look(-1, 5.6, 14.5, 0.4, 2.1, -6, 50);
  field(s, [-200, -260, 200, 3], 0, SEA);
  farShore(s);
  line(s);
  boat(s, t);
  rider(s, t);
  buggy(s, t);
});
