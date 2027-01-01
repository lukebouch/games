import test from 'node:test';
import assert from 'node:assert/strict';
import { games } from '../../games/server.ts';
import { Journal } from '../../kit/match/journal.ts';
import { testMatch } from '../../kit/testing/match.ts';
import type { Settings } from '../protocol.ts';

// Just two people, with one on each side in the games with teams.
const settings: Record<string, Settings> = {
  'boom-party': { robots: 0 },
  paintball: { map: 0, fill: 0 },
  splashdown: { fill: 0, party: 1 },
  'night-shift': { map: 0 },
  'hung-out-to-dry': { robots: 0 },
  'moving-day': { robots: 0 },
  jailbreak: { robots: 0 },
};
for (const [id, options] of Object.entries(settings))
  test(`${id} can be monitored without taking a view or making a journal file`, t => {
    const { m, run, leave } = testMatch(
      games.find(g => g.info.id === id)!,
      2,
      options,
    );
    run(6);
    assert.ok(m.monitor && m.journalPage && m.journal);
    const lines = m.journal()!.trimEnd().split('\n');
    assert.equal(JSON.parse(lines.pop()!).k, 'stopped');
    const fail = () => assert.fail('reading live data must leave the game alone');
    t.mock.method(Journal.prototype, 'text', fail);
    m.view = m.viewFor = m.journal = fail;

    const stats = m.monitor();
    assert.equal(stats.facts.Phase, 'play');
    assert.deepEqual(stats.players?.map(p => p.name).sort(), ['p1', 'p2']);
    assert.deepEqual(m.journalPage(), { from: 0, lines, total: lines.length, dropped: 0 });
    assert.deepEqual(m.monitor(), stats);
    assert.deepEqual(structuredClone(stats), stats, 'it can go to another thread');
    assert.deepEqual(m.journalPage(1)?.lines, lines.slice(1));
    leave(2);
    const next = m.journalPage(lines.length)!;
    assert.deepEqual(
      next.lines.map(l => JSON.parse(l).k),
      ['leave'],
    );
  });
