// The picture of how to play that shows the ring.
import { C } from '../../../engine/look.ts';
import { lerp } from '../../../kit/math.ts';
import type { Sketch } from '../../../kit/three/sketch.ts';
import { ramp, type Kit } from '../../../shared/client/tutorial.ts';
import { POSE, type Pose, fighter } from '../screen/models.ts';
import { BLUE, GRASS, PINK, RED, SAND, SEA, field, hut, pic, tree } from './scene.ts';

/** The ring's wall `r` metres round the middle, as much of it as is from `a` to `b` round. */
const wall = (k: Kit, s: Sketch, r: number, a: number, b: number) => {
  const { g } = k;
  const top: { x: number; y: number }[] = [];
  const foot: { x: number; y: number }[] = [];
  const n = 48;
  for (let i = 0; i <= n; i++) {
    const q = lerp(a, b, i / n);
    const x = Math.sin(q) * r;
    const z = Math.cos(q) * r;
    top.push(s.at(x, 5, z));
    foot.push(s.at(x, 0, z));
  }
  g.beginPath();
  for (const p of [...top, ...[...foot].reverse()]) g.lineTo(p.x, p.y);
  g.closePath();
  g.fillStyle = PINK + '48';
  g.fill();
  g.beginPath();
  for (const p of foot) g.lineTo(p.x, p.y);
  g.strokeStyle = PINK;
  g.lineWidth = 5;
  g.stroke();
};
/** The circle it is closing to. */
const next = ({ g }: Kit, s: Sketch, r: number) => {
  g.save();
  g.beginPath();
  for (let i = 0; i < 48; i++) {
    const q = (i * Math.PI) / 24;
    const p = s.at(Math.sin(q) * r, 0, Math.cos(q) * r);
    g.lineTo(p.x, p.y);
  }
  g.closePath();
  g.setLineDash([16, 12]);
  g.lineWidth = 5;
  g.strokeStyle = '#fff';
  g.stroke();
  g.restore();
};
/** The whole island from the air as the ring draws in, with someone running to stay in it. */
export const ring = pic(6, 2.6, (k, s, t) => {
  const r = lerp(17, 7.5, ramp(t, 0.6, 5));
  const run = ramp(t, 1.3, 4);
  const x = lerp(12.6, 3, run);
  const z = lerp(6, 1.2, run);
  const late = Math.hypot(x, z) > r;
  // Larger than life, as they are seen from so high up.
  const big = (x: number, z: number, yaw: number, p: Partial<Pose>) => {
    s.rig.reset().move(x, 0, z).ry(yaw).scale(1.7);
    fighter(s.rig, { ...POSE, ...p });
  };
  s.look(0, 19, 25, 0, 0, 1.2, 46);
  field(s, [-200, -200, 200, 24], -1, SEA);
  field(s, [-21, -15, 21, 12], -0.5, SAND);
  field(s, [-19.5, -13.5, 19.5, 10.5], 0, GRASS[0]);
  s.layer = 0;
  for (let i = -18; i < 18; i += 3) {
    for (let j = -12; j < 9; j += 3) {
      if (((i + j) / 3) & 1) s.flat(i, j, i + 3, j + 3, 0, GRASS[1]);
    }
  }
  s.paint();
  wall(k, s, r, Math.PI / 2, Math.PI * 1.5);
  next(k, s, 7.5);
  hut(s, -5, 0, -5, RED);
  hut(s, 5.5, 0, -7.5, C.yellow);
  hut(s, -14, 0, 3, BLUE);
  tree(s, 13, 0, -6);
  tree(s, -13, 0, -8, 0.9);
  tree(s, -3, 0, 5.5, 0.8);
  tree(s, 16.5, 0, 2, 0.9);
  big(-1.5, 0.6, -2.1, { c: BLUE, team: -1 });
  big(x, z, Math.atan2(9.6, 4.8), { c: RED, team: -1, stride: t * 10, pace: run > 0 && run < 1 ? 1 : 0 });
  s.paint();
  wall(k, s, r, -Math.PI / 2, Math.PI / 2);
  if (late) {
    const q = s.at(x, 4.6, z);
    k.say('!', q.x, q.y, { size: 9, color: PINK });
  }
});
