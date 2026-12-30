// Finds reachable ground for things on the outlying islands. Run by neighbours.mjs when rebuilding their levels.
import { fits } from '../../engine/body.ts';
import { buildNav, flood, nodeAt } from '../../engine/nav.ts';
import { cast, lieAt, overlaps, waterAt } from '../../engine/world.ts';
import { isClear, layout } from '../../games/splashdown/drops/supply.ts';
import { rideAt } from './reach.ts';

const { abs, hypot, round, min } = Math;
const cents = v => round(v * 100) / 100;
const off = (p, q) => hypot(p.x - q.x, p.z - q.z);
const spot = p => [p.x, p.y, p.z];

// Start on wide, dry land. In an archipelago there can be whole islands one has to swim or sail to. Count only
// substantial, connected patches that can be walked both ways without a running jump.
function reachable(nav) {
  const sample = [];
  for (let i = 0; i < nav.x.length; i++) {
    if (!nav.off[i] && !nav.low[i] && !nav.wet[i] && !(nav.x[i] % 6) && !(nav.z[i] % 6)) sample.push(i);
  }
  const good = new Uint8Array(nav.x.length);
  const sizes = [];
  const left = sample.filter((_, i) => !(i % 3));
  while (left.length && sizes.length < 24) {
    const from = [left[left.length >> 1]];
    const to = flood(nav, from);
    const back = flood(nav, from, { back: true });
    let n = 0;
    for (let i = left.length - 1; i >= 0; i--) {
      if (to[left[i]] && back[left[i]]) {
        left.splice(i, 1);
        n++;
      }
    }
    if (n >= 6) {
      for (let i = 0; i < good.length; i++) if (to[i] && back[i]) good[i] = 1;
    }
    sizes.push(n);
    if (left.length < sample.length * 0.01) break;
  }
  console.log('  walkable components (samples):', sizes.filter(n => n >= 6).join(', '));
  return good;
}

// Spare the ends of rides and all the things pressing G could be for. Don't bury a find in foliage.
function free(w, { x, y, z }) {
  if (overlaps(w, x - 0.6, y + 0.04, z - 0.6, x + 0.6, y + 1.8, z + 0.6)) return false;
  const { start, ids } = w.grid;
  const c = (z + w.d / 2) * w.w + x + w.w / 2;
  for (let i = start[c]; i < start[c + 1]; i++) {
    const b = w.boxes[ids[i]];
    if (
      b.deco &&
      b.y1 > y + 0.25 &&
      b.y0 < y + 1.8 &&
      x >= b.x0 - 0.5 &&
      x <= b.x1 + 0.5 &&
      z >= b.z0 - 0.5 &&
      z <= b.z1 + 0.5
    )
      return false;
  }
  return !(w.marks ?? []).some(
    m =>
      (abs(m.x - x) < 5 &&
        abs(m.z - z) < 5 &&
        abs(m.y - y) < 4 &&
        hypot(m.x - x, m.z - z) < (m.kind === 'craft' ? 5 : 3)) ||
      (m.to && abs(m.to[0] - x) < 3 && abs(m.to[2] - z) < 3),
  );
}

export function survey(w) {
  const nav = buildNav(w);
  const good = reachable(nav);
  const clear = (x, y, z) => {
    const i = nodeAt(nav, x, y, z, 0.3);
    return i >= 0 && good[i] && !nav.wet[i] && !nav.off[i] && !nav.low[i] && abs(nav.y[i] - y) < 0.07;
  };
  const floors = [];
  for (let i = 0; i < nav.x.length; i++) {
    const x = nav.x[i],
      z = nav.z[i];
    if (x % 1 || z % 1 || !good[i] || nav.off[i] || nav.low[i] || nav.wet[i]) continue;
    const y = cents(nav.y[i]);
    const p = { x, y, z };
    if (y < -0.4 || !fits(w, x, y + 0.01, z) || waterAt(w, x, y - 0.4, z) !== undefined || !free(w, p)) continue;
    if (!clear(x - 0.5, y, z) || !clear(x + 0.5, y, z) || !clear(x, y, z - 0.5) || !clear(x, y, z + 0.5)) continue;
    const roof = cast(w, x, y + 1.8, z, 0, 1, 0, 140);
    const up = y > lieAt(w, x, z) + 2;
    floors.push({ ...p, up, indoors: !!roof && roof.dist <= 6, open: !roof });
  }
  const drops = p =>
    [p, ...layout(p)].every(([x, y, z]) => {
      const i = nodeAt(nav, x, y, z, 0.75);
      return i >= 0 && good[i] && !nav.wet[i] && waterAt(w, x, y + 0.05, z) === undefined;
    });
  return { floors, drops };
}

// Keep a good distance between finds, counting a storey up as a little further than a walk of the same length.
// Spread them through buildings and over decks first, then out along the paths and beaches.
function spread(list, into, count, apart) {
  const near = list.map(() => 80 ** 2);
  let tried = 0;
  for (let n = 0; n < count; n++) {
    for (; tried < into.length; tried++) {
      const q = into[tried];
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        near[i] = min(near[i], (q.x - p.x) ** 2 + (q.z - p.z) ** 2 + ((q.y - p.y) * 1.6) ** 2);
      }
    }
    let best = -1;
    let most = 0;
    for (let i = 0; i < list.length; i++) {
      if (near[i] < apart * apart) continue;
      const p = list[i];
      const score = near[i] * (p.indoors ? 1.8 : p.up ? 1.3 : 1);
      if (score > most) {
        most = score;
        best = i;
      }
    }
    if (best < 0) break;
    into.push(list[best]);
  }
}

export function finds(floors, places) {
  const all = [];
  for (const p of places) {
    if (p.sea) continue;
    const list = floors.filter(q => off(p, q) <= p.r - 0.5).sort((a, b) => off(p, a) - off(p, b));
    const n = p.n ?? 16;
    const had = all.length;
    spread(
      list.filter(q => q.up || q.indoors),
      all,
      n,
      4,
    );
    spread(list, all, n - (all.length - had), 4.5);
    if (all.length - had < min(6, n)) throw new Error(`Too few places to put loot at ${p.name}`);
    console.log(`  ${p.name}: ${all.length - had} finds`);
  }
  const wild = floors.filter(q => places.every(p => off(p, q) > p.r + 1));
  spread(wild, all, Math.max(24, 245 - all.length), 14);
  console.log(`  ${all.length} finds, ${all.filter(p => p.indoors).length} under cover`);
  return all.map(spot);
}

export function clearings(w, { floors, drops }, loot) {
  const kept = [];
  for (const p of floors) {
    if (!p.open || p.x % 2 || p.z % 2 || kept.some(q => off(p, q) < 21)) continue;
    if (loot.some(([x, , z]) => abs(x - p.x) < 3 && abs(z - p.z) < 3)) continue;
    const at = spot(p);
    if (isClear(w, at) && drops(at) && !rideAt(w, p.x, p.z)) kept.push(p);
  }
  return kept.map(spot);
}
