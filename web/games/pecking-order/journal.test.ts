import test from 'node:test';
import assert from 'node:assert/strict';
import { steer } from './robot.ts';
import { courses } from './courses/index.ts';
import { peckingOrder, type PeckingMatch } from './match.ts';
import { testMatch } from '../../kit/testing/match.ts';

const lines = (m: PeckingMatch) => m.journal()!.trim().split('\n').map(l => JSON.parse(l) as { t: number; k: string } & Record<string, any>);

test('a match’s journal says what each line means, who played, where everyone was, what was drawn and how it ended', () => {
  const t = testMatch(peckingOrder, 3, { course: 0, laps: 3, strokes: 1, time: 15 }), m = t.m as PeckingMatch;
  let seq = 0;
  /** Everyone runs the open route, and the editor scribbles mud as soon as they can. */
  const play = () => {
    if (m.phase.is('race')) for (const p of m.players.list) if (t.people.find(q => q.id === p.id)?.connected) t.input(p.id, { a: 'run', seq: ++seq, ...steer(m.course, m.route, p.bird, p.id / 3) });
    if (m.phase.is('edit') && !m.used && m.editor) {
      const y = 100, x = m.course.middle(y);
      t.input(m.editor, { a: 'place', lap: m.lap, brush: 'mud', pts: Array.from({ length: 8 }, (_, i) => [x - 2 + i * 0.6, y]) });
    }
    t.tick();
  };
  for (let i = 0; i < 60 * 12; i++) play();
  t.leave(3);
  const early = lines(m);
  assert.equal(early.at(-1)!.k, 'stopped');
  t.join(3);
  for (let i = 0; i < 60 * 600 && !m.result; i++) play();
  assert.ok(m.result);
  const all = lines(m), first = all[0], kinds = new Set(all.map(l => l.k));
  assert.equal(first.k, 'match');
  assert.deepEqual([first.course, first.laps, first.players.length], [courses[0].name, 3, 3]);
  for (const k of kinds) assert.ok(k in first.legend, k);
  for (const k of ['go', 'at', 'finish', 'lap', 'editor', 'drew', 'leave', 'join', 'end']) assert.ok(kinds.has(k), k);
  const end = all.at(-1)!;
  assert.equal(end.k, 'end');
  assert.equal(end.result, m.result);
  assert.deepEqual(end.players.map((p: { id: number; score: number }) => [p.id, p.score]), m.standings().map(p => [p.id, p.score]));
  assert.equal(all.filter(l => l.k === 'lap').length, 3);
  assert.ok(all.every((l, i) => i === 0 || l.t >= all[i - 1].t));
});
