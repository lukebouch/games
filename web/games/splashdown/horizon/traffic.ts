// The ships, the airship and the balloons that go round out there, each on its own way (routes.ts).
import type { Boxes } from '../../../kit/three/boxes.ts';
import { hash } from '../../../engine/kit.ts';
import { SOLID, airship, balloon, bird, cargo, galleon, liner, sail, serpent } from './models.ts';
import { LANES, along, type At, type Lane } from './routes.ts';
import { horn } from './sounds.ts';
import type { Vista } from './vista.ts';

const { abs, floor, sin } = Math;
/** Seconds between the liner's horns. */
const HORN = 97;
/** How far over some of them roll. */
const ROLLS: Partial<Record<Lane['kind'], number>> = { sail: 0.1, galleon: 0.05 };

/** One on its lane: how far along it is, and which it is of that lane and of all. */
type Going = { lane: Lane; far: number; i: number; n: number; t: number; sea: number };
type Draws = (b: Boxes, going: Going) => void;
const DRAWN: Record<Lane['kind'], Draws> = {
  liner: (b, { t }) => liner(b, t),
  cargo: (b, { t }) => cargo(b, t),
  galleon: (b, { t, i }) => galleon(b, t, i),
  sail: (b, { n }) => sail(b, n),
  airship: (b, { t }) => airship(b, t),
  balloon: (b, { t, n }) => balloon(b, t, n),
  serpent: (b, { lane, far, t, sea }) => serpent(b, t, back => along(lane.way, far - back, spot), sea),
  geese: (b, { t }) => geese(b, t),
};
const at: At = { x: 0, z: 0, yaw: 0 };
const spot: At = { x: 0, z: 0, yaw: 0 };

export function drawTraffic(v: Vista) {
  const { t, sea } = v;
  let n = 0;
  for (const lane of LANES) {
    const { kind, way, y = 0 } = lane;
    for (let i = 0; i < lane.n; i++, n++) {
      const ahead = (i + hash(n, v.seed, 401) * (lane.n > 1 ? 0.6 : 1)) / lane.n;
      const far = t * lane.pace + ahead * way.length;
      along(way, far, at);
      if (kind === 'liner') v.hear(horn, at.x, at.z, floor(t / HORN) * HORN, 0.13);
      if (!v.sees(at.x, sea + y, at.z, lane.long)) continue;
      v.boxes.rig
        .reset()
        .move(at.x, sea + y + (y ? sin(t * 0.3 + n) * 3 : 0), at.z)
        .ry(at.yaw)
        .rz(sin(t * 0.9 + n * 2) * (ROLLS[kind] ?? 0));
      DRAWN[kind](v.boxes, { lane, far, i, n, t, sea });
    }
  }
}

/** Nine of them in a V. */
function geese(b: Boxes, t: number) {
  const r = b.rig;
  b.light = SOLID;
  for (let k = -4; k <= 4; k++) {
    r.push().move(k * 7, sin(t + k) * 1.2, abs(k) * 7);
    bird(b, 3.4, sin(t * 5 + k * 1.3), '#6d6a70');
    r.pop();
  }
}
