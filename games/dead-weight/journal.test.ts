import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import * as P from './physics.ts';
import { HaulMatch, deadWeight } from './match.ts';
import { testMatch } from '../../kit/testing/match.ts';

const lines = (m: HaulMatch) => m.journal()!.trim().split('\n').map(l => JSON.parse(l) as { t: number; k: string } & Record<string, any>);

test('a match’s journal says what each line means, who played, where the load and crew were, what it hit and how it ended', () => {
  const t = testMatch({ ...deadWeight, start: ctx => new HaulMatch(ctx as ConstructorParameters<typeof HaulMatch>[0], [0, 1]) }, 2, { retries: 0 });
  const m = t.m as HaulMatch, mover = (id: number) => m.world.movers.find(q => q.id === id)!;
  let seq = 0;
  const press = (id: number, dx = 0, dy = 0, g = 0) => t.input(id, { seq: ++seq, dx, dy, g });
  t.until(() => m.phase.is('play'), 10);
  // One takes a rope and hauls for a while.
  const l = m.world.load;
  Object.assign(mover(1), { x: l.x - 1.8, y: l.y });
  press(1, -1, 0, 1);
  for (let i = 0; i < 90; i++) { press(1, -1, 0, 1); m.tick(); }
  t.leave(2);
  assert.equal(lines(m).at(-1)!.k, 'stopped');
  t.join(2);
  // They let go, and the first job is put down on the drop-off.
  press(1, 0, 0, 2); m.tick();
  const c = m.course;
  found: for (let y = 0; y < c.H; y += 0.5) for (let x = 0; x < c.W; x += 0.5) for (let a = 0; a < 4; a++) {
    const at = { ...P.newWorld(c).load, x, y, a: a * Math.PI / 2 };
    if (P.parked(c, at)) { m.world.load = at; break found; }
  }
  t.until(() => m.job === 1 && m.phase.is('play'), 20);
  // The second is smashed, and with no second chances that is the end.
  for (let i = 0; i < 400 && m.phase.is('play'); i++) { Object.assign(m.world.load, { ...P.newWorld(m.course).load, x: 2, vx: -5, calm: 0 }); t.tick(); }
  t.until(() => false, G.OVER + 1);
  assert.ok(m.result);

  const all = lines(m), first = all[0], kinds = new Set(all.map(l => l.k));
  assert.equal(first.k, 'match');
  assert.deepEqual([first.jobs.length, first.players.length], [2, 2]);
  for (const k of kinds) assert.ok(k in first.legend, k);
  for (const k of ['job', 'at', 'grab', 'bump', 'done', 'leave', 'join', 'end']) assert.ok(kinds.has(k), k);
  assert.deepEqual(all.filter(l => l.k === 'done').map(l => l.outcome), ['delivered', 'ruined']);
  assert.ok(all.some(l => l.k === 'at' && l.movers.some((q: any) => q.id === 1 && q.hold && q.pull)));
  assert.ok(all.filter(l => l.k === 'bump').every(b => b.damage >= 0 && b.hp >= 0));
  const end = all.at(-1)!;
  assert.equal(end.k, 'end');
  assert.equal(end.result, m.result);
  assert.ok(end.players.find((p: any) => p.id === 1).pull > 0);
  assert.ok(all.every((l, i) => i === 0 || l.t >= all[i - 1].t));
});
