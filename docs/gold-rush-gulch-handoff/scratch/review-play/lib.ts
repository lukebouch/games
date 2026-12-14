// Shared by the review scripts. Nothing here writes in the repo.
export const REPO = '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64';
export const P = REPO + '/games/paintball';
import { cast, lieAt, type World } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/world.ts';
import type { Nav } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/nav.ts';

/** Whether there is open sky over a head at these feet. */
export const sky = (w: World, x: number, y: number, z: number) => !cast(w, x, y + 1.85, z, 0, 1, 0, 40);
/** under: below the lie with a roof over it. pit: below the lie in the open. up: above the lie. */
export type Layer = 'tunnel' | 'pit' | 'ground' | 'indoor' | 'up';
export const LAYERS: Layer[] = ['tunnel', 'pit', 'ground', 'indoor', 'up'];
export function layerOf(w: World, x: number, y: number, z: number): Layer {
  const h = y - lieAt(w, x, z);
  if (h > 1.3) return 'up';
  const open = sky(w, x, y, z);
  if (h < -1.3) return open ? 'pit' : 'tunnel';
  return open ? 'ground' : 'indoor';
}

/** Named places on Gold Rush Gulch, by where feet are. Both banks share a name with W or E. */
export function regionOf(w: World, x: number, y: number, z: number): string {
  const h = y - lieAt(w, x, z), bank = x < 0 || x === 0 && z > 0 ? 'W' : 'E';
  const inPit = (px: number, pz: number, hw: number, hd: number) => Math.abs(x - px) <= hw && Math.abs(z - pz) <= hd;
  const pit = inPit(14, -48, 13, 10) || inPit(6, -24, 9, 14) || inPit(0, 0, 10, 10) || inPit(-6, 24, 9, 14) || inPit(-14, 48, 13, 10);
  if (y < -1.3) {
    if (pit) return 'gulch floor';
    if (Math.abs(x + 14) <= 8.5 && Math.abs(z - 64) <= 4.5) return 'cavern W (wheel pit)';
    if (Math.abs(x - 14) <= 8.5 && Math.abs(z + 64) <= 4.5) return 'cavern E (hoard)';
    return `tunnels ${bank}`;
  }
  if (pit && y > -1.3 && y < 1.3) {
    if (Math.abs(x) <= 10.5 && Math.abs(z) <= 5.5) return 'trestle';
    if (Math.abs(Math.abs(z) - 28) <= 2) return z < 0 ? 'rope bridge N' : 'rope bridge S';
    return 'gulch rim/other over pit';
  }
  if (h > 1.3) {
    if (Math.abs(x) <= 10.5 && Math.abs(z) <= 5.5) return 'trestle';
    if (z < -50 && x < 28 && x > -64) return x > 0 ? 'falls rock (N)' : 'mesa walk NW';
    if (z > 50 && x > -28 && x < 64) return x < 0 ? 'mill rock (S)' : 'mesa walk SE';
    if (Math.abs(Math.abs(x) - 58.5) < 3 && Math.abs(z) < 3 && h > 5) return x < 0 ? 'bell tower' : 'water tower';
    if (Math.abs(z) < 23 && Math.abs(x) > 12 && Math.abs(x) < 50) return `street roofs/balconies ${bank}`;
    if (Math.abs(x) > 50 && Math.abs(x) < 76 && Math.abs(z) < 8) return x < 0 ? 'church/tower W' : 'depot/tower E';
    if (Math.abs(x) > 78 && Math.abs(z) > 24 && Math.abs(z) < 34) return x < 0 ? 'windmill' : 'claim lookout';
    return `other high ${bank}`;
  }
  if (Math.abs(z) <= 7.5 && Math.abs(x) < 76) return `main street ${bank}`;
  if (Math.abs(x) >= 76) return `home ${bank}`;
  if (!sky(w, x, y, z)) return `indoors ${bank}`;
  if (z < -22) return `north ground ${bank}`;
  if (z > 22) return `south ground ${bank}`;
  return `town backs ${bank}`;
}

/** Patches of nodes that touch, among those `ok` picks. */
export function patches(n: Nav, ok: (i: number) => boolean) {
  const idx: number[] = []; for (let i = 0; i < n.x.length; i++) if (ok(i)) idx.push(i);
  const left = new Set(idx), out: { n: number; x0: number; x1: number; z0: number; z1: number; y0: number; y1: number; nodes: number[] }[] = [];
  for (const s of idx) {
    if (!left.delete(s)) continue;
    const q = [s], p = { n: 0, x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity, y0: Infinity, y1: -Infinity, nodes: [] as number[] };
    while (q.length) {
      const i = q.pop()!, ci = Math.round(n.x[i] / n.cell + (n.nx - 1) / 2), ck = Math.round(n.z[i] / n.cell + (n.nz - 1) / 2);
      p.n++; p.nodes.push(i); p.x0 = Math.min(p.x0, n.x[i]); p.x1 = Math.max(p.x1, n.x[i]); p.z0 = Math.min(p.z0, n.z[i]); p.z1 = Math.max(p.z1, n.z[i]); p.y0 = Math.min(p.y0, n.y[i]); p.y1 = Math.max(p.y1, n.y[i]);
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (ci + a < 0 || ck + b < 0 || ci + a >= n.nx || ck + b >= n.nz) continue;
        const c = (ck + b) * n.nx + ci + a;
        for (let j = n.column[c]; j < n.column[c + 1]; j++) if (left.has(j) && Math.abs(n.y[j] - n.y[i]) <= 0.56) { left.delete(j); q.push(j); }
      }
    }
    out.push(p);
  }
  return out.sort((a, b) => b.n - a.n);
}
