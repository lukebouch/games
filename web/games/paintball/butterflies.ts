// One painted butterfly visits a pair of flowers, with a long pause at each.
// Daytime scenery only. Nothing here depends on a player or the match clock.
import type { Vector3 } from 'three';
import type { Rig } from '../../kit/three/rig.ts';
import { hash } from './kit.ts';

type Flower = readonly [x: number, y: number, z: number];
type Pattern = readonly [fore: string, hind: string, mark: string];
type Bed = readonly [from: Flower, to: Flower, pattern: Pattern];
const monarch: Pattern = ['#ff831c', '#ffd43b', '#ffffdf'];
const morpho: Pattern = ['#00d9e9', '#3086ff', '#fff3bd'];
const copper: Pattern = ['#ff637b', '#ffac29', '#fff6b8'];
const ink = '#27203e';

// Tops of sunlit flower heads beside the walking routes. Each loop stays
// among the flowers, with at least two viewing radii to the next loop.
export const beds: Record<string, readonly Bed[]> = {
  'Old Town': [
    [[-57.54, 1.42, 14.35], [-55.52, 1.42, 13.84], monarch],
    [[56.87, 1.92, 27.69], [56.36, 1.92, 27.36], morpho],
    [[-56.87, 1.92, -27.69], [-56.36, 1.92, -27.36], morpho],
    [[27.86, .42, 49.22], [28.59, .42, 49.19], copper],
  ],
  'Castle Creek': [
    // Daisies under the maypole ribbons and the two neighbouring water lilies.
    [[-120.5, 2.7, 0], [-120.53, 2.7, -.85], copper],
    [[120.5, 2.7, 0], [120.53, 2.7, .85], monarch],
    [[-73.7, -.03, -61.45], [-74, -.03, -60.9], morpho],
    [[73.7, -.03, 61.45], [74, -.03, 60.9], morpho],
  ],
  'Alpine Pass': [
    [[-77.43, .42, 21.21], [-76.75, .42, 21.84], monarch],
    [[77.43, .42, -21.21], [76.75, .42, -21.84], monarch],
    [[-91.29, .92, -38.69], [-90.51, .92, -39.72], copper],
    [[91.29, .92, 38.69], [90.51, .92, 39.72], copper],
  ],
  'Pirate Cove': [
    [[-25.58, .7, -4.66], [-24.36, .6, -4.74], morpho],
    [[26.64, .6, 4.26], [25.42, .7, 4.34], morpho],
    [[4.24, .6, 26.26], [3.02, .7, 26.34], morpho],
    [[7.64, .6, -24.74], [6.42, .7, -24.66], morpho],
  ],
};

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

export function butterflies(map: string, r: Rig, eye: Vector3, t: number) {
  const flowers = beds[map];
  if (!flowers) return;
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
