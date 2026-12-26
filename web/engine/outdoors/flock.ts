import type { Rig } from '../../kit/three/rig.ts';
import type { World } from '../world.ts';

const SEABIRD = { feather: '#fff8e5', bill: '#e2a63d' };
const LANDBIRD = { feather: '#41475a', bill: '#303542' };

/** Daytime flocks bank round the field, alternating a few beats with a long glide. */
export function flock(r: Rig, w: World, time: number, group: number) {
  const rx = w.w * (group ? 0.33 : 0.41);
  const rz = w.d * (group ? 0.42 : 0.3);
  const angle = (time * 8) / (rx + rz) + group * 3.3 + (w.backdrop.land?.seed ?? 0);
  const { feather, bill } = w.backdrop.land?.base === 'coast' ? SEABIRD : LANDBIRD;
  for (let i = 0; i < (group ? 3 : 5); i++) {
    const side = i % 2 ? -1 : 1;
    const rank = Math.ceil(i / 2);
    const phase = time + i * 1.7;
    const a = angle - (rank * 2.5) / rx;
    const x = (rx + side * rank * 2) * Math.cos(a);
    const z = (rz + side * rank * 2) * Math.sin(a);
    const y = w.ceiling + 5 + 6 * group + 1.6 * Math.sin(phase * 0.55);
    const beat = Math.max(0, Math.sin(phase * 1.3)) * Math.sin(phase * 10);
    r.reset()
      .move(x, y, z)
      .ry(Math.atan2(rx * Math.sin(a), -rz * Math.cos(a)))
      .rz(0.18 + Math.sin(phase) * 0.12);
    r.box(0.19, 0.17, 0.68, feather).box(0.14, 0.09, 0.2, bill, 0, 0, -0.39);
    for (const s of [-1, 1]) {
      r.push()
        .rz(s * (0.27 + beat * 0.68))
        .box(0.56, 0.1, 0.28, feather, s * 0.28);
      r.move(s * 0.54, 0, 0)
        .rz(s * (-0.46 + beat * 0.21))
        .box(0.44, 0.07, 0.19, '#31394c', s * 0.21, 0, 0.06)
        .pop();
    }
  }
}
