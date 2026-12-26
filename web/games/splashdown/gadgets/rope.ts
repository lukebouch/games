// The hook's rope, from a hand to wherever its end has got to.
import { still } from '../../../kit/canvas/motion.ts';
import { clamp } from '../../../kit/math.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { ROPE, grapnel } from './models.ts';
import type { User } from './user.ts';

/** Into how many pieces it is drawn while it flies. */
const PIECES = 9;

/** `own` for one that starts right by your eye. `time` is in seconds. */
export function drawRope(r: Rig, q: User, own: boolean, time: number) {
  const { hand } = q;
  const dx = q.ex - hand.x;
  const dy = q.ey - hand.y;
  const dz = q.ez - hand.z;
  const d = Math.hypot(dx, dy, dz);
  if (d < 0.15) return;
  // Loose while it flies, in a wave that dies down as it pulls tight.
  const slack = still() ? 0 : (q.on ? Math.max(0, 0.35 - q.out * 0.6) : 0.35) * Math.min(1, d / 6);
  const n = own || slack > 0.01 ? PIECES : 1;
  const sx = dz / d;
  const sz = -dx / d;
  let ax = hand.x;
  let ay = hand.y;
  let az = hand.z;
  for (let i = 1; i <= n; i++) {
    // Your own is thinnest by your eye, in short pieces that grow.
    const f = own ? (i / n) ** 2 : i / n;
    const w = Math.sin(f * 11 - time * 34) * slack * Math.sin(f * Math.PI);
    const bx = hand.x + dx * f + sx * w;
    const by = hand.y + dy * f + Math.cos(f * 9 - time * 29) * slack * 0.6 * Math.sin(f * Math.PI);
    const bz = hand.z + dz * f + sz * w;
    r.reset().limb(ax, ay, az, bx, by, bz, own ? clamp(0.008 + d * f * 0.006, 0.01, 0.045) : 0.045, ROPE);
    ax = bx;
    ay = by;
    az = bz;
  }
  const near = Math.min(d, 0.4) / d;
  grapnel(
    r
      .reset()
      .move(q.ex - dx * near, q.ey - dy * near, q.ez - dz * near)
      .ry(Math.atan2(-dx, -dz))
      .rx(Math.atan2(dy, Math.hypot(dx, dz)))
      .rz(q.on ? 0 : time * 14)
      .scale(1.15),
  );
}
