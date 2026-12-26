// Pictures of how to play: out of the plane, and on the way down.
import { C } from '../../../engine/look.ts';
import { device } from '../../../kit/input/device.ts';
import { lerp } from '../../../kit/math.ts';
import type { Sketch } from '../../../kit/three/sketch.ts';
import { ramp } from '../../../shared/client/tutorial.ts';
import { canopy, hung, type Shape } from '../chute.ts';
import { LIP } from '../flight.ts';
import { plane } from '../models.ts';
import { POSE, fighter } from '../screen/models.ts';
import { BLUE, GRASS, RED, SAND, SEA, field, man, pic, press, tree } from './scene.ts';

/** The island from high up, `by` metres further on, with its houses and trees. */
const island = (s: Sketch, by: number) => {
  field(s, [-900, -30, 900, 900], -70, SEA);
  field(s, [-105, 60 + by, 75, 190 + by], -69, SAND);
  field(s, [-95, 70 + by, 65, 180 + by], -68, GRASS[0]);
  for (const [x, z, c] of [
    [-50, 100, RED],
    [-15, 92, BLUE],
    [30, 105, C.yellow],
  ] as const) {
    s.rig
      .reset()
      .up(14, 9, 11, C.cream, x, -68, z + by)
      .up(17, 5, 14, c, x, -59, z + by);
  }
  for (const [x, z] of [
    [-75, 90],
    [-34, 84],
    [8, 82],
    [48, 88],
    [-62, 130],
    [10, 140],
  ])
    tree(s, x, -68, z + by, 3);
  s.paint();
};
/** Someone under their canopy, or falling on their front while it is still packed. */
const jumper = (s: Sketch, [x, y, z]: readonly [number, number, number], a: Shape, t: number) => {
  const flat = 1 - Math.min(1, a.open * 2.2);
  const hand = (e: -1 | 1, pulled: number) =>
    [e * lerp(0.36, 0.72, flat), lerp(1.12 - 0.72 * pulled, 0.72, flat), -0.15] as const;
  if (a.open) {
    canopy(hung(s.rig, x, y, z, a), a, RED, t);
    s.paint();
  }
  fighter(hung(s.rig, x, y, z, { ...a, nose: a.nose - 1.35 * flat }).move(0, -1.25, 0), {
    ...POSE,
    c: RED,
    team: -1,
    air: true,
    hands: [hand(-1, a.left), hand(1, a.right)],
  });
  s.paint();
};
const CREW = ['#f0503c', '#8f5be8', '#12b5b0', '#ff8a1f', '#ffcf3f', '#2f7de0'];
/** Seen from behind the plane, someone runs down its hold and off the ramp, and their parachute opens. */
export const jump = pic(6, 3, (k, s, t) => {
  const go = 1.6;
  const u = t - go;
  const on = Math.max(0, u);
  const yaw = Math.PI + 0.5;
  const c = Math.cos(yaw);
  const d = Math.sin(yaw);
  const px = 9.5 + on * 3.2;
  const pz = 24 + on * 6;
  const at = (x: number, z: number) => [px + x * c + z * d, pz - x * d + z * c] as const;
  s.look(-3, 9.6, -13, 1, 6.6, 6, 54);
  island(s, 0);
  plane(s.rig.reset().move(px, 6.6, pz).ry(yaw), t, 1);
  s.paint();
  const run = (n: number, x: number, z: number, away: number) => {
    const [i, j] = at(x, z);
    man(s, [i, 6.6, j], yaw + away, { c: CREW[n], team: -1, stride: t * 9, pace: away ? 0.9 : 0 });
  };
  for (const [n, x, z] of [
    [1, -1.9, 3],
    [2, 1.9, 5],
    [3, -1.7, 7.5],
  ] as const)
    run(n, x, z, 0);
  if (u < 0) run(0, 0.2, lerp(3, LIP, t / go), Math.PI);
  s.paint();
  if (u >= 0) {
    const [x, z] = [9.5 + 0.2 * c + LIP * d, 24 - 0.2 * d + LIP * c];
    const open = ramp(u, 0, 1.3);
    jumper(
      s,
      [x - u * 0.7, 7.85 - 1.1 * Math.min(1, u) - u * 0.55, z - 1.4 * Math.min(1, u * 1.5) - u * 0.5],
      { open, head: 0.3, nose: -0.15, bank: 0, left: 0, right: 0 },
      t,
    );
  }
  press(k, 'W', '↑', '↑', u < 0);
});
/** How far their nose is up, 1 to -1: down and level again, and then up. */
function tipped(t: number) {
  if (t < 4) return 0;
  return t < 6 ? -ramp(t, 4, 4.7) * (1 - ramp(t, 5.7, 6)) : ramp(t, 6, 6.7) * (1 - ramp(t, 7.5, 8));
}
/** Seen from behind, they bank one way and the other, then nose down and gain speed, and nose up and slow. */
export const steer = pic(8, 1, (k, s, t) => {
  const turns = t < 4;
  const w = turns ? (t * Math.PI) / 2 : 0;
  const pull = Math.sin(w);
  const bank = 0.7 * Math.sin(w) ** 3;
  const tip = tipped(t);
  s.look(0, 9.5, -14, 0, 5.6, 0, 58);
  island(s, 0);
  jumper(
    s,
    [turns ? -(1 - Math.cos(w)) * 1.6 : 0, 4 + Math.abs(bank) * -0.5 + tip * 1.3, 0],
    {
      open: 1,
      head: Math.PI - bank * 0.5,
      nose: -0.15 + tip * 0.6,
      bank,
      left: Math.max(0, -pull),
      right: Math.max(0, pull),
    },
    t,
  );
  const left = pull < -0.25;
  const right = pull > 0.25;
  const down = tip < -0.25;
  const up = tip > 0.25;
  if (device() === 'keys') {
    k.key('W', 170, 420, down);
    k.key('A', 92, 495, left);
    k.key('S', 170, 495, up);
    k.key('D', 248, 495, right);
  } else {
    const [arrow] = [left && '←', right && '→', down && '↑', up && '↓'].filter(a => a !== false);
    k.key(arrow ?? '→', 130, 495, !!arrow);
  }
});
