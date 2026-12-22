import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readdirSync, readFileSync } from 'node:fs';
import { farOf } from '../../paintball/far/far.ts';
import type { Level } from '../../paintball/level.ts';
import { surroundings, type Surroundings } from '../../paintball/surroundings.ts';
import { PACE, rampAt } from '../flight.ts';
import { FIRST, bang } from './eruption.ts';
import { LANES, WHALES, along } from './routes.ts';

const { horizon } = await import(new URL('../../../scripts/splashdown-island/horizon.mjs', import.meta.url).href) as { horizon(sea: number): Surroundings };
const land = horizon(-0.6), seen = land.far!.seen;
/** The middle of each face of everything out there, and how low and high it goes. */
const faces = seen.flatMap(f => farOf({ ...land, far: { clear: 1, seen: [f] } }, [-0.4, 0.72, 0.57]).flatMap(m => Array.from({ length: m.pos.length / 12 }, (_, i) => {
  const at = (j: number) => [0, 3, 6, 9].map(k => m.pos[i * 12 + k + j]), mid = (v: number[]) => v.reduce((a, b) => a + b) / 4, y = at(1);
  return { kind: f.kind, x: mid(at(0)), z: mid(at(2)), low: Math.min(...y), high: Math.max(...y) };
})));

test('the horizon is one a level may have', () => { assert.ok(surroundings.safeParse(land).success); });
test('nothing out there comes near where anyone can go', () => {
  // The island's edge is 320 east and west and 280 north and south, with boats and docks along it.
  const nearest = faces.reduce((a, b) => (Math.hypot(a.x, a.z) < Math.hypot(b.x, b.z) ? a : b));
  assert.ok(Math.hypot(nearest.x, nearest.z) > 430, `${nearest.kind} at ${Math.round(nearest.x)}, ${Math.round(nearest.z)}`);
});
test('everything stands in the sea, but for what floats', () => {
  for (const f of seen) if (f.kind !== 'floating') { const low = Math.min(...faces.filter(p => p.kind === f.kind && Math.hypot(p.x - f.x, p.z - f.z) < 1200).map(p => p.low)); assert.ok(low <= land.water, `${f.kind} starts at ${low}`); }
});
test('no ship runs aground, and nothing that flies hits a mountain', () => {
  const at = { x: 0, z: 0, yaw: 0 };
  for (const l of LANES) {
    const y = l.y ?? 0, near = faces.filter(p => p.high > y - 25 && p.low < y + 60);
    for (let s = 0; s < l.way.length; s += 15) {
      along(l.way, s, at);
      const hit = near.find(p => Math.hypot(p.x - at.x, p.z - at.z) < Math.min(38, l.long * 0.6));
      assert.ok(!hit, `${l.kind} into the ${hit?.kind} at ${Math.round(at.x)}, ${Math.round(at.z)}`);
    }
  }
  for (const w of WHALES) assert.ok(!faces.some(p => Math.hypot(p.x - w.x, p.z - w.z) < 60));
});
test('what goes round never jumps, even where its way begins again', () => {
  const a = { x: 0, z: 0, yaw: 0 }, b = { x: 0, z: 0, yaw: 0 };
  for (const l of LANES) for (let s = -30; s < l.way.length + 30; s += 1) {
    along(l.way, s, a); along(l.way, s + 1, b);
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 1.05 && Math.abs(Math.sin((a.yaw - b.yaw) / 2)) < 0.05, `${l.kind} at ${s}`);
  }
});
test('the volcano goes up as the ramp comes down, for everyone to see, and has died down before the next', () => {
  assert.ok(rampAt(FIRST) === 1 && FIRST < 560 / PACE / 2);
  assert.equal(bang(-5), null);
  let last = -1, times = 0;
  for (let t = 0; t < 400; t += 0.5) { const e = bang(t); if (e === 0) { times++; assert.equal(last, -1); } last = e ?? -1; }
  assert.ok(times >= 3);
});
test('it is cheap enough to have there all match long, and costs Paintball nothing', () => {
  assert.ok(faces.length < 125_000, `${faces.length} faces`);
  const levels = new URL('../../paintball/levels/', import.meta.url);
  for (const f of readdirSync(levels).filter(f => f.endsWith('.json'))) assert.equal((JSON.parse(readFileSync(new URL(f, levels), 'utf8')) as Level).surroundings?.far, undefined);
});
