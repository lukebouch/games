// One painted butterfly visits a pair of flowers, with a long pause at each.
// Daytime scenery only. Nothing here depends on a player or the match clock.
import type { Vector3 } from 'three';
import type { Rig } from '../kit/three/rig.ts';
import { hash } from './kit.ts';

type Flower = readonly [x: number, y: number, z: number];
/** The colours of a butterfly's wings. */
export type Pattern = readonly [fore: string, hind: string, mark: string];
/** Two flowers a butterfly goes between. */
export type Bed = readonly [from: Flower, to: Flower, pattern: Pattern];
const ink = '#27203e';

/** The wings hinge at the thorax. A dark border, two painted panels and a
 * pair of little spots show through on the reverse as each wing folds. */
function wings(r: Rig, [fore, hind, mark]: Pattern, fold: number, sip: number) {
  r.box(0.033, 0.036, 0.158, ink).box(0.05, 0.045, 0.045, ink, 0, -0.003 * sip, -0.078);
  for (const s of [-1, 1]) {
    r.box(0.012, 0.03, 0.044, ink, s * 0.012, -0.028, 0);
    r.push()
      .move(s * 0.01, 0, -0.086)
      .ry(-s * 0.44)
      .rx(0.37 - 0.32 * sip);
    r.box(0.009, 0.009, 0.064, ink, 0, 0, -0.032).box(0.017, 0.017, 0.02, mark, 0, 0, -0.064).pop();
    r.push()
      .move(s * 0.012, 0.006, 0)
      .rz(s * fold);
    r.box(0.127, 0.014, 0.104, ink, s * 0.068, 0, 0.051);
    r.box(0.092, 0.018, 0.073, hind, s * 0.062, 0, 0.054);
    r.box(0.034, 0.022, 0.031, mark, s * 0.094, 0, 0.07);
    r.ry(s * 0.24).box(0.182, 0.015, 0.117, ink, s * 0.09, 0, -0.041);
    r.box(0.078, 0.014, 0.026, ink, s * 0.124, 0, -0.11);
    r.box(0.109, 0.019, 0.083, fore, s * 0.072, 0, -0.04);
    r.box(0.044, 0.021, 0.046, hind, s * 0.119, 0, -0.025);
    r.box(0.028, 0.023, 0.028, mark, s * 0.151, 0, -0.065).pop();
  }
}

export function butterflies(flowers: readonly Bed[], r: Rig, eye: Vector3, t: number) {
  for (const [[x, y, z], [tx, ty, tz], pattern] of flowers) {
    if ((x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2 > 15 ** 2) continue;
    const seed = hash(Math.round(x), Math.round(z), 48);
    // Half a lap consists of a rest and a flight. Ease around an ellipse
    // so the approach and departure share a tangent at either flower.
    const half = (t / (4.2 + seed) + seed * 2) % 2;
    const u = Math.max(0, ((half % 1) - 0.39) / 0.61);
    const arc = u * u * (3 - 2 * u);
    const a = (Math.floor(half) + arc) * Math.PI;
    const co = Math.cos(a);
    const si = Math.sin(a);
    const dx = tx - x;
    const dz = tz - z;
    const f = 0.5 - 0.5 * co;
    const air = Math.min(1, Math.abs(si) * 3.5);
    const beat = Math.sin(t * (29 + 5 * seed) + 1.12 * Math.sin(4 * t));
    const sip = (1 - air) * Math.max(0, Math.sin(t * 4.9 + seed)) ** 6;
    const px = x + f * dx - 0.42 * dz * si;
    const pz = z + f * dz + 0.42 * dx * si;
    const py = y + f * (ty - y) + 0.043 + Math.abs(si) * (0.45 + 0.062 * Math.sin(4 * a + seed) - 0.022 * beat);
    const d = Math.hypot(eye.x - px, eye.y - py, eye.z - pz);
    const size = Math.min(1, (d - 0.8) / 1.45, (12 - d) / 4);
    if (size <= 0) continue;
    const yaw = Math.atan2(-0.5 * dx * si + 0.42 * dz * co, -0.5 * dz * si - 0.42 * dx * co);
    const fold = (1 - air) * (0.71 + 0.52 * Math.sin(3.6 * t + a)) + air * (0.46 + 0.79 * beat);
    r.reset()
      .move(px, py, pz)
      .ry(yaw)
      .rx(0.24 * air * Math.cos(arc * Math.PI) - 0.135 * sip)
      .rz(0.31 * air)
      .scale(size);
    wings(r, pattern, fold, sip);
  }
}
