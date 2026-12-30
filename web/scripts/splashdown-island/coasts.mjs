// node scripts/splashdown-island/coasts.mjs
// Reduce the three actual maps to what can be made out across the water. No other level, buildings, objects or
// navigation data have to be downloaded or built to see one of these from the island being played.
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { buildLevel } from '../../engine/level.ts';
import { farOf } from '../../engine/far/far.ts';
import { surroundings } from '../../engine/surroundings.ts';
import { MAPS } from '../../games/splashdown/maps.ts';
import { catalogue } from '../../games/splashdown/pieces/index.ts';
import { skyline } from './skyline.mjs';
import { cleared } from '../../games/splashdown/visitors/grounds.ts';

const at = path => new URL(`../../games/splashdown/${path}`, import.meta.url);
const { ceil, floor, max, min, round } = Math;
// About a pixel per metre even on the nearest shore. Keep the edges of coves and narrow passes between islands.
const step = 9;
function relief(w, level) {
  const { terrain: t, backdrop, water } = w;
  const sea = backdrop.land.water;
  const cols = 2 * ceil(t.w / step / 2);
  const rows = 2 * ceil(t.d / step / 2);
  const cells = Buffer.alloc(cols * rows * 2);
  const colours = [];
  const at = (x, z) => (floor(z / step) + rows / 2) * cols + floor(x / step) + cols / 2;
  const pools = water.filter(p => p.y > sea + 0.5);
  for (let k = 0; k < rows; k++) {
    for (let i = 0; i < cols; i++) {
      const x = (i - cols / 2 + 0.5) * step;
      const z = (k - rows / 2 + 0.5) * step;
      const patch = [];
      for (let dz = -3; dz <= 3; dz += 3) {
        for (let dx = -3; dx <= 3; dx += 3) {
          const X = floor(x + dx + t.w / 2);
          const Z = floor(z + dz + t.d / 2);
          if (X >= 0 && X < t.w && Z >= 0 && Z < t.d) patch.push(Z * t.w + X);
        }
      }
      if (patch.length < 3) continue;
      // Slightly favour the high side of a slope to keep the ridgeline, without letting one spike fill a whole cell.
      patch.sort((a, b) => t.h[b] - t.h[a]);
      const q = patch[floor(patch.length / 3)];
      let y = t.h[q];
      let c = t.cap[q];
      const pool = pools.find(p => x >= p.x0 && x < p.x1 && z >= p.z0 && z < p.z1 && p.y > y);
      if (pool) {
        y = pool.y;
        c = level.palette?.shallow ?? '#56b9b7';
      }
      if (y <= sea + 0.1) continue;
      if (!colours.includes(c)) colours.push(c);
      const n = 2 * (k * cols + i);
      cells[n] = max(1, round(y - sea));
      cells[n + 1] = colours.indexOf(c);
    }
  }

  return { at, sea, cells, cols, colours };
}

function coast(level) {
  const w = buildLevel(level, catalogue);
  const { boxes, backdrop } = w;
  const { at, sea, cells, cols, colours } = relief(w, level);
  // A few hundred solid silhouettes stand in for the thousands of planks, windows, branches and leaves. Take the
  // highest thing in each patch, keeping its actual colour, position and height. Give trees a trunk under the crown.
  const { blocks, skip } = skyline(w, level, (x, z) => cells[at(x, z) * 2]);
  const peaks = new Map();
  for (const b of boxes) {
    if (b.y1 < sea + 4 || b.form || b.axle?.kind === 'ferris') continue;
    const x = round((b.x0 + b.x1) / 2);
    const z = round((b.z0 + b.z1) / 2);
    if (skip(x, z)) continue;
    const key = at(x, z);
    const y = cells[key * 2];
    const top = round(b.y1 - sea);
    if (top - y < 4 || (!y && b.y0 < sea) || (b.glow && top - y < 8)) continue;
    const crown = b.part && !/rock|boulder|stump|cliff/.test(b.part.piece);
    if (!crown && b.deco && !b.glow && min(b.x1 - b.x0, b.z1 - b.z0) < 0.45) continue;
    const score = top - y + min(5, Math.sqrt((b.x1 - b.x0) * (b.z1 - b.z0))) + (b.glow ? 3 : 0);
    if ((peaks.get(key)?.score ?? 0) < score) peaks.set(key, { x, z, y, top, score, b, crown });
  }
  for (const { x, z, y, top, b, crown } of [...peaks.values()].sort((a, b) => b.score - a.score).slice(0, 220)) {
    const h = top - y;
    if (crown && h > 5) {
      const wide = min(10, max(5, round(h * 0.7)));
      const leaf = /palm/.test(b.part.piece) ? 2 : ceil(h * 0.56);
      blocks.push([x, y, z, 2, h - leaf, 2, '#644838'], [x, top - leaf, z, wide, leaf, wide, b.c]);
    } else {
      const w = min(step, max(4, round(b.x1 - b.x0)));
      const d = min(step, max(4, round(b.z1 - b.z0)));
      blocks.push([x, y, z, w, h, d, b.glow ? '#736158' : b.c]);
      if (b.glow) blocks.push([x, top, z, w, 2, d, b.c, true]);
    }
  }
  return { step, cols, cells: cells.toString('base64'), colours, rock: level.soil ?? backdrop.land.rock, blocks };
}

const coasts = {};
for (const { file } of MAPS) {
  const level = JSON.parse(readFileSync(at(`levels/${file}.json`), 'utf8'));
  const shape = (coasts[file] = coast(file === 'island' ? cleared(level) : level));
  const land = { ...level.surroundings, far: { clear: 4000, seen: [{ kind: 'coast', x: 600, z: 640, ...shape }] } };
  surroundings.parse(land);
  const faces = farOf(land, [-0.4, 0.72, 0.57]).reduce((n, mesh) => n + mesh.pos.length / 12, 0);
  console.log(
    `${level.name}: ${faces} faces, ${shape.blocks.length} blocks, ${gzipSync(JSON.stringify(shape)).length} bytes gzipped`,
  );
}
writeFileSync(at('horizon/coasts.json'), JSON.stringify(coasts) + '\n');
