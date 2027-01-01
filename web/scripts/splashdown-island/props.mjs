// Small props can straddle a step even when the square under their middle is flat. Measure the actual base, including
// offset parts like the loungers in front of an umbrella, in the orientation in which it will be built.
import { Kit, spin } from '../../engine/kit.ts';
import { pieceOf } from '../../games/splashdown/pieces/index.ts';

function shapes({ piece, turn = 0, set }) {
  const k = new Kit({ name: piece, w: 40, d: 40 });
  k.placed(0, 0, 0, turn, () => pieceOf(piece).build(k, set));
  return k.boxes;
}

export function baseOf(p) {
  const { piece } = p;
  // The chassis overhangs the wheels. A high bank can swallow the bonnet.
  const low = piece === 'station-wagon' || piece === 'midway-planter' ? 0.6 : 0.1;
  const base = shapes(p).filter(b => !b.hide && b.y0 <= low && b.y1 > 0);
  if (!base.length) throw new Error('No base for ' + piece);
  return [
    Math.min(...base.map(b => b.x0)),
    Math.min(...base.map(b => b.z0)),
    Math.max(...base.map(b => b.x1)),
    Math.max(...base.map(b => b.z1)),
  ];
}

/** Keep each run of boards clear of the bank, even at a bend. Ground heights are in half metres. */
export function decks(sites, Y, cellOf, cells) {
  for (const s of sites) {
    if (!['boat-dock', 'plank-walk', 'stilt-house'].includes(s.piece)) continue;
    const { x, z, deck = s.y ?? 0 } = s;
    for (const b of shapes(s)) {
      if (b.deco || b.y1 !== 0 || b.y0 >= 0) continue;
      for (const [c] of cells([x + b.x0, z + b.z0, x + b.x1, z + b.z1])) {
        Y[c] = Math.min(Y[c], Math.ceil(2 * deck) - 1);
      }
    }
    if (s.piece !== 'boat-dock') continue;
    // Ease down to the arch on the landward end of the pier.
    for (let i = 0; i < 10; i++) {
      for (const side of [-1.5, -0.5, 0.5, 1.5]) {
        const [dx, dz] = spin(side, -s.set.l / 2 - i - 0.5, s.turn);
        const c = cellOf(x + dx, z + dz);
        Y[c] = Math.min(Y[c], 2 * deck + i);
      }
    }
  }
}

/** Keep the ground below the planks, and step up to the ends where the road hasn't already been levelled. */
export function bridgeBanks(sites, Y, cells, approach = 12) {
  for (const s of sites) {
    if (!['log-bridge', 'rim-bridge', 'basalt-bridge', 'park-covered-bridge'].includes(s.piece)) continue;
    const { x, z, set } = s;
    const alongZ = s.turn % 2;
    const rim = s.piece === 'rim-bridge';
    const half = set.l / 2;
    const width = Math.ceil(set.w / 2 + (rim ? 0.7 : 0));
    const top = Math.round(2 * (rim ? s.on : s.deck));
    const a = alongZ ? width : half + approach;
    const b = alongZ ? half + approach : width;
    for (const [c, X, Z] of cells([x - a, z - b, x + a, z + b])) {
      const d = Math.abs(alongZ ? Z - z : X - x) - half;
      if (d < 0) {
        Y[c] = Math.min(Y[c], top - (rim ? 3 : 1));
      } else if (d === 0) {
        // If the lip ends halfway across a cell, the other half must be a step up to it.
        Y[c] = top - 1;
      } else if (Math.abs(alongZ ? X - x : Z - z) <= (rim ? width : 2)) {
        const rise = Math.max(0, Math.floor(d - (rim ? 1.5 : 0)));
        Y[c] = Math.max(top - rise, Math.min(Y[c], top + rise));
      }
    }
  }
}

/** Smooth a step under a prop on dry land. Don't build out into the water or cut into a hillside to make it fit. */
export function bedIn(p, Y, cellOf, cells) {
  const { x, z } = p;
  const [a, b, u, v] = baseOf(p);
  const y = Y[cellOf(x, z)];
  for (const [c] of cells([x + a, z + b, x + u, z + v])) {
    if (Y[c] < 0 || Math.abs(y - Y[c]) > 2) throw new Error(`${p.piece} at ${x},${z} needs a better site`);
    Y[c] = y;
  }
}
