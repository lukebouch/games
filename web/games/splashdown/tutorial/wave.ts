// The picture of how to play that shows the great wave.
import { lerp } from '../../../kit/math.ts';
import type { Sketch } from '../../../kit/three/sketch.ts';
import { ramp } from '../../../shared/client/tutorial.ts';
import { GRASS, PINK, RED, SAND, SEA, field, man, pic, tree } from './scene.ts';

/** The wave itself at `z`, `tall` metres high and `u` of the way in. */
const breaker = (s: Sketch, z: number, tall: number, u: number, t: number) => {
  for (let i = -9; i < 9; i++) {
    const h = tall * (0.9 + 0.1 * Math.sin(i * 1.7 + t * 2));
    s.rig
      .reset()
      .move(i * 7 + 3.5, 0, z)
      .up(7, h, 3.4, i & 1 ? '#2b86c4' : '#3195d2')
      .up(7, h * 0.72, 3, '#56bde2', 0, 0, 1.6)
      .up(7, 0.5 + 0.4 * u, 1.5, '#fffaf0', 0, h - 0.2, 0.9 + u)
      .up(7, 0.35 + 0.3 * u, 1.3, '#fffaf0', 0, 0, 3 + u);
  }
};
/** The great wave comes in and goes over the beach, and someone gets up the hill ahead of it. */
export const wave = pic(7, 3.1, (k, s, t) => {
  // How far in it is, along z, how high it stands, and how far up the beach the water is after it has broken.
  const u = ramp(t, 0, 4);
  const z = lerp(-60, -5, u);
  const tall = lerp(2.6, 6.4, u) * (1 - ramp(t, 3.8, 4.8));
  const up = ramp(t, 3.7, 4.9) * (1 - ramp(t, 5.6, 7));
  const shore = lerp(-7.5, 3.4, up);
  const run = ramp(t, 1, 3.6);
  s.look(-8.5, 4.4, 12.5, 0.9, 2.1, -4, 47);
  field(s, [-200, -260, 200, z], 0, '#2f8fcb');
  field(s, [-80, Math.max(z, -16), 80, 40], -0.02, SAND);
  // The sea draws back before it.
  field(s, [-200, z, 200, Math.max(shore - 4 * ramp(t, 1, 3) * (1 - up), z)], 0, SEA);
  if (tall > 0.1) breaker(s, z, tall, u, t);
  s.paint();
  if (up > 0.05) {
    for (let i = -20; i < 20; i++)
      s.rig.reset().up(3, 0.16, 0.8, '#fffaf0', i * 3, 0, shore + 0.5 * Math.sin(i * 2.1 + t * 2));
    s.paint();
  }
  // A hill by the beach, with somewhere to stand on it.
  [11, 8.4, 6].forEach((w, i) => {
    s.layer = i + 1;
    s.rig.reset().up(w, 1, w * 0.86, GRASS[i & 1], 5.4, i, -1);
    s.paint();
  });
  tree(s, 3.6, 3, -3, 0.8);
  s.paint();
  const x = lerp(-3.4, 4.2, run);
  // Up a step of the hill at each of these.
  const y = [-0.1, 1.2, 2.4].filter(edge => x >= edge).length;
  const going = run > 0 && run < 1;
  man(s, [x, y, 0.9], going ? -Math.PI / 2 : 0.6, { c: RED, team: -1, stride: t * 10, pace: going ? 1 : 0 });
  s.paint();
  if (t > 0.3 && t < 1.9) {
    const q = s.at(-3.2, 3.1, 0.9);
    k.say('!', q.x, q.y, { size: 9, color: PINK });
  }
});
