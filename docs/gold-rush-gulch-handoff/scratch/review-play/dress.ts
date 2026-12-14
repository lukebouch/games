// Dressing that does not stop bodies or paint, in the two tunnels: how much of the view it fills on each bank.
import { worldOf } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/maps/index.ts';
const w = worldOf(9) as any;
const keys = new Set<string>(); for (const b of w.boxes) for (const k of Object.keys(b)) keys.add(k);
console.log('box fields:', [...keys].join(' '));
const inT = (b: any, side: number) => { const cx = (b.x0 + b.x1) / 2 * side, cz = (b.z0 + b.z1) / 2 * side, cy = (b.y0 + b.y1) / 2; return cy < -0.3 && cx > -40 && cx < -29 && cz > -32 && cz < 46; };
for (const side of [1, -1]) {
  const all = w.boxes.filter((b: any) => inT(b, side)), ghost = all.filter((b: any) => b.ghost || b.thin || b.deco || b.soft || b.pass);
  const vol = (l: any[]) => l.reduce((s, b) => s + (b.x1 - b.x0) * (b.y1 - b.y0) * (b.z1 - b.z0), 0);
  const flags = new Map<string, [number, number]>(); for (const b of all) { const k = Object.keys(b).filter(k => !['x0', 'x1', 'y0', 'y1', 'z0', 'z1', 'c'].includes(k) && b[k]).sort().join('+') || 'plain'; const r = flags.get(k) ?? [0, 0]; r[0]++; r[1] += vol([b]); flags.set(k, r); }
  console.log(side === 1 ? 'WEST tunnel' : 'EAST tunnel', 'boxes', all.length, 'volume', vol(all).toFixed(1), [...flags].map(([k, r]) => `${k}: ${r[0]} boxes ${r[1].toFixed(1)} m3`).join('; '));
  const lamps = w.lamps.filter((l: any) => l.y < -0.3 && l.x * side > -40 && l.x * side < -29 && l.z * side > -32 && l.z * side < 46);
  console.log('  lamps', lamps.length, 'by z (as the west bank):', lamps.map((l: any) => (l.z * side).toFixed(0)).sort((a: string, b: string) => +a - +b).join(' '));
}
