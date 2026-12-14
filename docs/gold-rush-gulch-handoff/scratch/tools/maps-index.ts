// The repo's list of maps with one of them swapped for the level in $LEVEL (see hook.mjs).
// It takes Pirate Cove's place (slot 7) by default: the same size class (not large, 16 seats), so rules keyed by a map's place still fit.
import { readFileSync } from 'node:fs';
const REPO = process.env.REPO ?? '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64';
const real = await import(`${REPO}/games/paintball/maps/index.ts`);
const { buildLevel } = await import(`${REPO}/games/paintball/level.ts`);
const level = JSON.parse(readFileSync(process.env.LEVEL ?? '/tmp/gold-rush-gulch/skeleton.json', 'utf8'));
const slot = Number(process.env.SLOT ?? 7);
export const MAPS: { name: string; level: any }[] = real.MAPS.map((m: any, i: number) => i === slot ? { name: level.name, level } : m);
const built = new Map<number, any>();
export function worldOf(id: number) {
  const w = built.get(id) ?? buildLevel(MAPS[id].level);
  built.set(id, w);
  return w;
}
