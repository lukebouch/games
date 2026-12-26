// What the pictures of how to play are made of: people, trees, houses and ground.
import { C } from '../../../engine/look.ts';
import { device } from '../../../kit/input/device.ts';
import { Sketch } from '../../../kit/three/sketch.ts';
import type { Kit, Picture } from '../../../shared/client/tutorial.ts';
import * as G from '../fight/numbers.ts';
import { POSE, type Pose, fighter } from '../screen/models.ts';

export const W = 1000;
export const H = 562.5;
export const [RED, BLUE] = G.TEAM_COLORS;
export const PINK = '#ff3d7f';
export const SEA = '#3aa3dc';
export const SAND = '#ecd9a0';
export const GRASS = ['#78bd4e', '#83c957'];
export const pic = (loop: number, still: number, draw: (k: Kit, s: Sketch, t: number) => void): Picture => ({
  view: [0, 0, W],
  loop,
  still,
  draw(k, t) {
    const { g } = k;
    g.save();
    g.beginPath();
    g.rect(0, 0, W, H);
    g.clip();
    k.box(0, 0, W, H, '#7fd0f2');
    // The page how to play is on may show another game's too, so the water guns are out only while this is drawn.
    draw(k, new Sketch(g, W, H), t);
    g.restore();
  },
});
export const man = (
  s: Sketch,
  [x, y, z]: readonly [x: number, y: number, z: number],
  yaw: number,
  p: Partial<Pose>,
  tip = 0,
) => {
  s.rig.reset().move(x, y, z).ry(yaw).rx(tip);
  fighter(s.rig, { ...POSE, ...p });
};
export const tree = (s: Sketch, x: number, y: number, z: number, k = 1) => {
  s.rig
    .reset()
    .up(0.7 * k, 2.4 * k, 0.7 * k, '#8c5a35', x, y, z)
    .up(3 * k, 1.6 * k, 3 * k, '#3f9148', x, y + 2 * k, z)
    .up(2.1 * k, 1.3 * k, 2.1 * k, '#4faa52', x, y + 3.5 * k, z)
    .up(k, 0.8 * k, k, '#66bd5c', x, y + 4.8 * k, z);
};
/** One flat piece of ground, under whatever is drawn after it. */
export const field = (s: Sketch, [x0, z0, x1, z1]: readonly [number, number, number, number], y: number, c: string) => {
  s.layer = 0;
  s.flat(x0, z0, x1, z1, y, c);
  s.paint();
};
export const hut = (s: Sketch, x: number, y: number, z: number, c: string) => {
  s.rig
    .reset()
    .up(4, 2.6, 3.4, C.cream, x, y, z)
    .up(4.6, 0.7, 4, c, x, y + 2.6, z)
    .up(3, 0.7, 2.6, c, x, y + 3.3, z);
  s.layer = 2;
  s.rig.reset().up(0.9, 1.7, 0.1, '#8c5a35', x, y, z + 1.71);
  s.layer = 1;
};
export const lawn = (s: Sketch) => {
  field(s, [-60, -60, 60, 14], 0, GRASS[0]);
  s.layer = 0;
  for (let x = -18; x < 18; x += 3) {
    for (let z = -18; z < 12; z += 3) {
      if (((x + z) / 3) & 1) s.flat(x, z, x + 3, z + 3, 0, GRASS[1]);
    }
  }
  s.paint();
};
/** A button to press on the device in use, low on the left. */
export const press = (k: Kit, keys: string, pad: string, touch: string, down: boolean) =>
  k.key({ keys, pad, touch }[device()], 130, 495, down);
