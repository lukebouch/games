// A railway to run a real train on (games/splashdown/railway): its bed, its rails, what carries it over water and what
// lets it through a hill.
// It is all one piece, because a line that bends as it pleases has to be fitted column by column to ground that is
// square. A script lays it out: scripts/splashdown-island/railway.mjs.
import { both } from '../../../../engine/pieces/parts.ts';
import { data } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';
import { buildBridge } from './bridges.ts';
import { buildCrossing, whistleBoards } from './crossings.ts';
import { BALLAST, type Crossing, Line, LOOKS, type Places } from './line.ts';
import { buildTunnel, digTunnel, isDug } from './tunnels.ts';

const RAIL = '#8d95a3';
const TIE = ['#5f4733', '#6d523b', '#664c37'];
/** What the ballast goes over into at its edges. */
const GRIT = '#b3ac9f';
/** How far apart ties are, or as near to it as comes out even all the way round. */
const TIES_EVERY = 0.68;

/** The ground: a bed of ballast, or what is dug out for a tunnel. */
function bed(line: Line) {
  const inRoad = (s: number, [at, width]: Crossing) => line.apart(s, at) < width / 2 + 0.2;
  for (const c of line.cells.values()) {
    const off = Math.abs(c.off);
    const colour = off < 1.9 ? BALLAST : GRIT;
    if (line.tunnel(c.s)) {
      if (isDug(line, c)) digTunnel(line, c, colour);
    } else if (!line.bridge(c.s) && off <= 2.6) {
      const road = line.places.crossings.some(q => inRoad(c.s, q));
      line.k.dig(c.x, c.z, c.x + 1, c.z + 1, c.y, road ? undefined : colour);
    }
  }
}

function track(line: Line) {
  for (let i = 0; i < line.keys.length; i++) {
    for (const side of both) line.beam([i * 2, side * 0.75, 0.16], [i * 2 + 2, side * 0.75, 0.16], 0.12, 0.15, RAIL);
  }
  const ties = Math.round(line.length / TIES_EVERY);
  for (let i = 0; i < ties; i++) {
    const s = (i * line.length) / ties;
    const bridge = line.bridge(s);
    const wide = bridge && LOOKS[bridge[2]] !== 'stone' ? 3.8 : 2.4;
    line.put(0.27, 0.13, wide, TIE[i % 3], s, 0, 0);
  }
}

/**
 * `keys` are points two metres apart all the way round, each an x, how high the bed is and a z, the last one two metres
 * from the first. The rest are places along it in metres from the first of them: bridges as where each begins, how long
 * it is and which of LOOKS it is, and `legs` where one stands on something; tunnels as where each begins and its length;
 * refuges to stand in while a train goes by, and which side they are on; `ways` where a cave dug after it opens into a
 * tunnel, on which side and how wide; crossings with how wide the road is and whether it has gates.
 */
piece(
  'Underground',
  'both',
  'Railway',
  { keys: data(), bridges: data(), legs: data(), tunnels: data(), refuges: data(), crossings: data(), ways: data() },
  (k, { keys, legs, ...places }) => {
    if (keys.length < 3) return;
    const line = new Line(k, keys as unknown as Line['keys'], {
      ...(places as unknown as Omit<Places, 'legs'>),
      legs: (legs as readonly number[][]).flat(),
    });
    bed(line);
    track(line);
    for (const bridge of line.places.bridges) buildBridge(line, bridge);
    for (const tunnel of line.places.tunnels) buildTunnel(line, tunnel);
    for (const crossing of line.places.crossings) buildCrossing(line, crossing);
    for (const crossing of line.places.crossings) whistleBoards(line, crossing);
    const [x, y, z] = line.keys[0];
    k.mark('railway', x, y, z, { n: line.keys.length });
  },
);
