// The notes that go up from whoever plays.
import { still } from '../../../kit/canvas/motion.ts';
import type { Boxes, Light } from '../../../kit/three/boxes.ts';
import type { Here, Player } from './here.ts';

/** How far off they are seen, in metres. */
export const NOTED = 70;
/** What shines by itself is lit by this. */
export const LIT: Light = [0.95, 0.95, 0.95, 0];

/** Over somebody `d` metres off, one to a beat. */
export function notes(here: Here, boxes: Boxes, p: Player, d: number) {
  if (d > NOTED || still()) return;
  const { beat, stage } = here;
  const r = boxes.rig;
  const c = stage.colour(p.id);
  const faces = stage.field.cam.rotation.y;
  const many = 2 + p.busy;
  boxes.light = LIT;
  for (let i = 0; i < many; i++) {
    const f = (beat / 4 + i / many) % 1;
    const n = Math.floor(beat / 4 + i / many) * 7 + i * 3 + p.id;
    const side = Math.sin(n * 2.4);
    const k = Math.min(1, f * 7, (1 - f) * 3) * (0.8 + d * 0.012);
    r.reset()
      .move(p.at.x + side * (0.35 + f * 0.6), p.y + 1.85 + f * 1.35, p.at.z + Math.cos(n * 1.7) * 0.4)
      .ry(faces)
      .rz(0.16 * Math.sin(f * 9 + n))
      .scale(k);
    r.box(0.13, 0.09, 0.03, c, 0, 0, 0).box(0.024, 0.26, 0.024, c, 0.055, 0.12, 0);
    if (n % 3) r.box(0.09, 0.05, 0.024, c, 0.1, 0.23, 0);
    else
      r.box(0.13, 0.09, 0.03, c, 0.22, 0.02, 0)
        .box(0.024, 0.26, 0.024, c, 0.275, 0.14, 0)
        .box(0.24, 0.045, 0.024, c, 0.165, 0.26, 0);
  }
}
