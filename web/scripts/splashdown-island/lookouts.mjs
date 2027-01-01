// Fishing, binoculars and camps on the new islands. All on a round trip on foot, out from under trees and eaves,
// and clear of pickups, chests and rides. The same sight and casting tests are used in play.
import { cast, groundAt, sees } from '../../engine/world.ts';
import { MAPS } from '../../games/splashdown/maps.ts';
import { castable, floats, level, lookout } from '../../games/splashdown/parklife/ground.ts';
import { clearCast, fitsKite, fitsSpring, fitsStall, offRoad } from './bare.ts';
import { HULL, ROOM } from '../../games/splashdown/parklife/stand.ts';

const { atan2, cos, hypot, min, round, sin } = Math;
const turn = a => round(a * 1000) / 1000;
const row = ({ x, y, z, yaw }) => [x, y, z, yaw];
const distance = (p, q) => hypot(p.x - q.x, p.z - q.z);
const jitter = p => sin(p.x * 12.9 + p.z * 78.2);

function rods(w, open) {
  const clear = clearCast(w);
  const possible = [];
  for (const p of open) {
    // Stand right on the bank or pier, with water a short cast in front, room behind for the camera.
    for (let i = 0; i < 12; i++) {
      const yaw = turn((i * Math.PI) / 6);
      for (const out of [7, 5.5, 4.2]) {
        const at = { ...p, yaw, out };
        const f = floats(w, at);
        if (!f || !castable(w, at) || !clear(at, f) || cast(w, p.x, p.y + 1.7, p.z, sin(yaw), 0.1, cos(yaw), 4))
          continue;
        const pier = p.y > groundAt(w, p.x, p.z) + 0.4;
        const score = (pier ? 5 : 0) + min(3, f.deep) + 0.3 * out - Math.abs(p.y - f.y - 1) + jitter(p);
        possible.push({ ...at, score, water: f.water });
        break;
      }
    }
  }
  return possible;
}

function views(w, open, here, there) {
  const x = there.x - here.x;
  const z = there.z - here.z;
  const options = [];
  for (const p of open) {
    const far = hypot(p.x - x, p.z - z);
    const yaw = turn(atan2(p.x - x, p.z - z));
    // A clear line out to sea on either side of the other island's centre.
    if (
      ![yaw, yaw - 0.08, yaw + 0.08].every(a => {
        const d = min(360, far);
        return sees(w, p.x, p.y + 1.6, p.z, p.x - sin(a) * d, p.y + ((10 - p.y) * d) / far, p.z - cos(a) * d);
      })
    )
      continue;
    if (lookout(w, { ...p, yaw })) options.push({ ...p, yaw, score: min(p.y, 45) - far / 12 + jitter(p) });
  }
  return options;
}

export function parks(w, { floors, bare }, { loot, clearings, places }) {
  const here = MAPS.find(m => m.name === w.name);
  const busy = [...loot.map(([x, , z]) => ({ x, z, r: 1 })), ...clearings.map(([x, , z]) => ({ x, z, r: 2 }))];
  for (const m of w.marks ?? []) busy.push({ ...m, r: m.kind === 'craft' ? HULL + 1 : 1.5 });
  const open = floors.filter(p => p.open && !(p.x % 2) && !(p.z % 2));
  const take = (kind, options, apart, count) => {
    const kept = [];
    const r = ROOM[kind];
    for (const p of options.sort((a, b) => b.score - a.score)) {
      if (kept.some(q => distance(p, q) < apart) || !bare(p, r)) continue;
      if (busy.some(q => Math.abs(p.x - q.x) < r + q.r && distance(p, q) < r + q.r)) continue;
      kept.push(p);
      busy.push({ ...p, r });
      if (kept.length >= count) break;
    }
    return kept;
  };
  const viewers = MAPS.filter(m => m !== here).flatMap(m => take('viewer', views(w, open, here, m), 64, 6));
  // A clear strip between a tree and the water can be less than two metres wide.
  const banks = floors.filter(p => p.open && bare(p, ROOM.rod));
  const casts = Object.groupBy(rods(w, banks), p => p.water);
  // The hot pools, deep coves and marsh channels have shorter stretches of usable shoreline.
  const spacing = { hot: 26, deep: 26, marsh: 27 };
  const fishing = Object.entries(casts).flatMap(([water, list]) =>
    take('rod', list, spacing[water] ?? 31, water === 'sea' ? 14 : 6),
  );
  const flat = open
    .filter(p => level(w, p, 1.6) && offRoad(w, p, 1.6))
    .map(p => ({
      ...p,
      yaw: turn(Math.atan2(p.x, p.z) + jitter(p) * 2),
      score: jitter(p),
    }));
  const near = (p, like) => places.some(q => !q.sea && (!like || q.like === like) && distance(p, q) < q.r);
  const pools = flat.filter(p => level(w, p, 2) && offRoad(w, p, 2.6) && fitsSpring(w, p));
  const springs = take(
    'spring',
    pools.map(p => ({ ...p, score: p.score + (near(p, 'Geyser Basin') ? 5 : 0) })),
    30,
    8,
  );
  const stalls = take(
    'stall',
    flat.filter(p => near(p) && fitsStall(w, bare, p)),
    50,
    10,
  );
  const fires = take(
    'fire',
    flat.filter(p => !p.up && offRoad(w, p, 2.2) && level(w, p, 1.9)),
    50,
    16,
  );
  const kites = take(
    'kite',
    flat.filter(p => !near(p) && fitsKite(w, bare, p)).map(p => ({ ...p, score: p.score + min(2, p.y / 14) })),
    66,
    10,
  );
  return {
    RODS: fishing.map(p => [...row(p), p.water, p.out]),
    VIEWERS: viewers.map(row),
    FIRES: fires.map(row),
    SPRINGS: springs.map(row),
    STALLS: stalls.map(row),
    KITES: kites.map(row),
  };
}
