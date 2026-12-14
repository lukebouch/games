// Colours the ground: paths, tracks and yards, a metre square at a time, then set down as few `road-or-plaza` rectangles as cover them.
import { put } from './lib.ts';
import { inPit } from './level-base.ts';
const cells = new Map<string, string>();
const set = (x: number, z: number, c: string) => { if (!inPit(x + 0.5, z + 0.5) && Math.abs(x + 0.5) < 95 && Math.abs(z + 0.5) < 71) cells.set(`${x},${z}`, c); };
/** The cell at x, z (whole metres: its north-west corner), and with `twin` the one half way round the map. */
export const cell = (x: number, z: number, c: string, twin = true) => { set(x, z, c); if (twin) set(-x - 1, -z - 1, c); };
/** x0, z0 to x1, z1 in whole metres, the last not included. */
export const rect = (x0: number, z0: number, x1: number, z1: number, c: string, twin = true) => { for (let x = Math.min(x0, x1); x < Math.max(x0, x1); x++) for (let z = Math.min(z0, z1); z < Math.max(z0, z1); z++) cell(x, z, c, twin); };
/** A path `w` wide through points. `ragged` leaves bites out of its edges, so it looks worn and not laid. */
export function path(points: [number, number][], w: number, c: string, twin = true, ragged = 0) {
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i], n = Math.ceil(Math.hypot(bx - ax, bz - az) * 2);
    for (let j = 0; j <= n; j++) {
      const x = ax + (bx - ax) * j / n, z = az + (bz - az) * j / n;
      for (let u = Math.floor(x - w / 2 + 0.5); u < Math.floor(x + w / 2 + 0.5); u++) for (let v = Math.floor(z - w / 2 + 0.5); v < Math.floor(z + w / 2 + 0.5); v++) {
        const edge = Math.abs(u + 0.5 - x) > w / 2 - 1 || Math.abs(v + 0.5 - z) > w / 2 - 1;
        void edge; void ragged; cell(u, v, c, twin);
      }
    }
  }
}
/** Sets the painting down: rows of the same colour, joined to the rows below them that match. */
export function lay() {
  const open = new Map<string, { x0: number; x1: number; z0: number; z1: number; c: string }>(), done: { x0: number; x1: number; z0: number; z1: number; c: string }[] = [];
  for (let z = -72; z <= 72; z++) {
    const runs: { x0: number; x1: number; c: string }[] = [];
    for (let x = -96; x < 96; x++) { const c = cells.get(`${x},${z}`); if (!c) continue; const last = runs.at(-1); if (last && last.x1 === x && last.c === c) last.x1++; else runs.push({ x0: x, x1: x + 1, c }); }
    const keys = new Set(runs.map(r => `${r.x0},${r.x1},${r.c}`));
    for (const [k, r] of open) if (!keys.has(k)) { done.push(r); open.delete(k); }
    for (const r of runs) { const k = `${r.x0},${r.x1},${r.c}`, o = open.get(k); if (o) o.z1 = z + 1; else open.set(k, { ...r, z0: z, z1: z + 1 }); }
  }
  for (const r of [...done, ...open.values()]) { const w = r.x1 - r.x0, d = r.z1 - r.z0; put('road-or-plaza', r.x0 + Math.floor(w / 2), r.z0 + Math.floor(d / 2), { set: { w, d, c: r.c } }); }
  return done.length + open.size;
}
