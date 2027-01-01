import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from './rules.ts';
import { splashdown, type Splashdown } from './match.ts';
import { testMatch } from '../../kit/testing/match.ts';

const lines = (m: Splashdown) =>
  m
    .journal()!
    .trim()
    .split('\n')
    .map(l => JSON.parse(l) as { t: number; k: string } & Record<string, any>);

test(
  'a match’s log says what each line means, who played, how everyone came down, what they found, who soaked whom and how it ended',
  { timeout: 120_000 },
  () => {
    // Robots learn a map against the clock, which here stands still, so they learn it straight away.
    Object.defineProperty(performance, 'now', { value: () => 0, configurable: true, writable: true });
    try {
      const t = testMatch(splashdown, 1, { ...R.defaults(), party: R.SOLO, minutes: 7, fill: 3 });
      const m = t.m as Splashdown;
      t.run(5);
      assert.equal(lines(m).at(-1)!.k, 'stopped');
      // Keep a person in until the first ring closes so the log includes the fight, wherever it closes.
      const p = m.find(1)!;
      p.shield = Infinity;
      t.until(() => {
        p.outside = 0;
        return false;
      }, 140);
      t.m.leave(1);
      t.until(() => false, 900);
      assert.ok(m.result);
      const all = lines(m);
      const first = all[0];
      const kinds = new Set(all.map(l => l.k));
      assert.equal(first.k, 'match');
      assert.equal(first.players.length, m.players.length);
      for (const k of kinds) assert.ok(k in first.legend, `${k} is explained`);
      for (const k of ['jump', 'land', 'take', 'move', 'hit', 'out', 'ring', 'at', 'mind', 'leave', 'end'])
        assert.ok(kinds.has(k), k);
      assert.equal(all.at(-1)!.k, 'end');
      assert.equal(all.at(-1)!.result, m.result);
      assert.ok(all.at(-1)!.played > 60);
      // Nobody lands who never jumped, nor goes out twice.
      const who = (k: string) => all.filter(l => l.k === k).map(l => l.id ?? l.on);
      for (const id of who('land')) assert.ok(who('jump').includes(id), `${id} jumped`);
      const outs = who('out');
      assert.equal(new Set(outs).size, outs.length);
      assert.equal(outs.length, m.players.filter(p => p.fate).length);
      assert.ok(all.every((l, i) => i === 0 || l.t >= all[i - 1].t));
    } finally {
      delete (performance as { now?: unknown }).now;
    }
  },
);
