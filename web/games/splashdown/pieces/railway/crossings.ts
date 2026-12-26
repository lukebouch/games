// Where roads go over the line, and the boards beside it that tell the driver so.
import { both, WHITE } from '../../../../engine/pieces/parts.ts';
import { beam, type Crossing, type Line } from './line.ts';

/** Nobody drives along the beach: anything wider than this has boards but no crosses. */
const WIDEST_ROAD = 7.5;
/** How far before a crossing the driver whistles. */
const WHISTLE = 58;
const RED = '#e2483d';
const INK = '#2c2f36';

/** Boards to roll across on. */
function boards(line: Line, [s, width]: Crossing) {
  const n = Math.max(3, Math.round(width / 1.1));
  for (let i = 0; i < n; i++) {
    const u = s - width / 2 + ((i + 0.5) * width) / n;
    const c = i % 2 ? '#8d6b4a' : '#7c5c3e';
    line.put(width / n - 0.05, 0.2, 1.28, c, u, 0, 0.02);
    for (const e of both) line.put(width / n - 0.05, 0.2, 0.8, c, u, e * 1.28, 0.02);
  }
}

/** Gates come with crosses of their own, and move, so the game draws those. Only what is solid of them stands here. */
function gatePosts(line: Line, [s, width]: Crossing) {
  for (const e of both) {
    for (const o of both) {
      const [x, y, z] = line.by(s + e * (width / 2 + 0.3), o * 3.1);
      line.k.off(0.16, 3, 0.16, WHITE, x, y - 0.5, z);
    }
  }
}

/** A cross on a post either side, to say that a train may come. */
function crosses(line: Line, [s, width]: Crossing) {
  const { k } = line;
  const reach = 0.62;
  for (const e of both) {
    const u = s + e * (width / 2 + 0.9);
    const [x, y, z] = line.by(u, e * 2.9);
    k.off(0.2, 2.9, 0.2, WHITE, x, y - 0.3, z);
    const { dx, dz } = line.on(u);
    const px = dx * reach;
    const pz = dz * reach;
    for (const r of both) {
      beam(k, [x - px, y + 2.3 - r * reach, z - pz], [x + px, y + 2.3 + r * reach, z + pz], 0.08, 0.24, WHITE);
      beam(
        k,
        [x - px * 0.2, y + 2.3 - r * reach * 0.2, z - pz * 0.2],
        [x + px * 0.2, y + 2.3 + r * reach * 0.2, z + pz * 0.2],
        0.1,
        0.2,
        RED,
      );
    }
  }
}

export function buildCrossing(line: Line, crossing: Crossing) {
  const [, width, gates] = crossing;
  boards(line, crossing);
  if (width > WIDEST_ROAD) return;
  if (gates) gatePosts(line, crossing);
  else crosses(line, crossing);
}

/** A board either side of a crossing that tells the driver to whistle, wherever there is ground to stand it on. */
export function whistleBoards(line: Line, [s]: Crossing) {
  for (const e of both) {
    const u = s - e * WHISTLE;
    const atRoad = line.places.crossings.some(([at]) => line.within(u, [at - 6, 12]));
    if (line.tunnel(u) || line.bridge(u) || atRoad) continue;
    line.put(0.12, 1.7, 0.12, WHITE, u, e * 2.45, -0.2);
    line.put(0.08, 0.6, 0.6, WHITE, u, e * 2.45, 1.4);
    for (const o of [-0.17, 0, 0.17]) line.put(0.1, o ? 0.4 : 0.26, 0.07, INK, u, e * 2.45 + o, 1.5);
    line.put(0.1, 0.07, 0.4, INK, u, e * 2.45, 1.5);
  }
}
