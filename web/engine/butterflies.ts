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
  r.box(.033, .036, .158, ink).box(.05, .045, .045, ink, 0, -.003 * sip, -.078);
  for (const s of [-1, 1]) {
    r.box(.012, .03, .044, ink, s * .012, -.028, 0);
    r.push().move(s * .01, 0, -.086).ry(-s * .44).rx(.37 - .32 * sip);
    r.box(.009, .009, .064, ink, 0, 0, -.032).box(.017, .017, .02, mark, 0, 0, -.064).pop();
    r.push().move(s * .012, .006, 0).rz(s * fold);
    r.box(.127, .014, .104, ink, s * .068, 0, .051);
    r.box(.092, .018, .073, hind, s * .062, 0, .054);
    r.box(.034, .022, .031, mark, s * .094, 0, .07);
    r.ry(s * .24).box(.182, .015, .117, ink, s * .09, 0, -.041);
    r.box(.078, .014, .026, ink, s * .124, 0, -.11);
    r.box(.109, .019, .083, fore, s * .072, 0, -.04);
    r.box(.044, .021, .046, hind, s * .119, 0, -.025);
    r.box(.028, .023, .028, mark, s * .151, 0, -.065).pop();
  }
}

export function butterflies(flowers: readonly Bed[], r: Rig, eye: Vector3, t: number) {
  for (const [[x, y, z], [tx, ty, tz], pattern] of flowers) {
    if ((x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2 > 15 ** 2) continue;
    const seed = hash(Math.round(x), Math.round(z), 48);
    // Half a lap consists of a rest and a flight. Ease around an ellipse
    // so the approach and departure share a tangent at either flower.
    const half = (t / (4.2 + seed) + seed * 2) % 2;
    const u = Math.max(0, (half % 1 - .39) / .61), arc = u * u * (3 - 2 * u);
    const a = (Math.floor(half) + arc) * Math.PI, co = Math.cos(a), si = Math.sin(a);
    const dx = tx - x, dz = tz - z, f = .5 - .5 * co;
    const air = Math.min(1, Math.abs(si) * 3.5);
    const beat = Math.sin(t * (29 + 5 * seed) + 1.12 * Math.sin(4 * t));
    const sip = (1 - air) * Math.max(0, Math.sin(t * 4.9 + seed)) ** 6;
    const px = x + f * dx - .42 * dz * si, pz = z + f * dz + .42 * dx * si;
    const py = y + f * (ty - y) + .043 + Math.abs(si) * (.45 + .062 * Math.sin(4 * a + seed) - .022 * beat);
    const d = Math.hypot(eye.x - px, eye.y - py, eye.z - pz);
    const size = Math.min(1, (d - .8) / 1.45, (12 - d) / 4);
    if (size <= 0) continue;
    const yaw = Math.atan2(-.5 * dx * si + .42 * dz * co, -.5 * dz * si - .42 * dx * co);
    const fold = (1 - air) * (.71 + .52 * Math.sin(3.6 * t + a)) + air * (.46 + .79 * beat);
    r.reset().move(px, py, pz).ry(yaw).rx(.24 * air * Math.cos(arc * Math.PI) - .135 * sip).rz(.31 * air).scale(size);
    wings(r, pattern, fold, sip);
  }
}
