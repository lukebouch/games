// When a game hears of its next match in the browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Ahead } from '../client/ahead.ts';
import type { ClientGame } from '../client/game.ts';
import type { RoomView } from '../protocol.ts';

const room = (phase: RoomView['phase'], game: string, ahead?: unknown) =>
  ({ phase, game, ...(ahead !== undefined && { ahead }) }) as RoomView;
function setup() {
  const heard: [string, unknown][] = [];
  const waiting = new Set<(g: ClientGame) => void>();
  const game = (id: string) => ({ prepare: (a: unknown) => heard.push([id, a]) }) as unknown as ClientGame;
  const loaded: Record<string, ClientGame | null> = {
    one: game('one'),
    two: game('two'),
    slow: null,
    plain: {} as ClientGame,
    broken: {
      prepare() {
        throw new Error('broken');
      },
    } as unknown as ClientGame,
  };
  const ahead = new Ahead(id =>
    id in loaded
      ? {
          now: loaded[id],
          ready: run => {
            waiting.add(run);
            return () => void waiting.delete(run);
          },
        }
      : undefined,
  );
  const load = () => {
    loaded.slow = game('slow');
    for (const run of waiting) run(loaded.slow);
    waiting.clear();
  };
  return { ahead, load, heard: () => heard.splice(0) };
}

test('a game hears of each match dealt once, and that nobody waits for one any more', () => {
  const { ahead, heard } = setup();
  ahead.saw(room('pick', ''));
  assert.deepEqual(heard(), []);
  for (let i = 0; i < 3; i++) ahead.saw(room('setup', 'one', { day: 1 }));
  assert.deepEqual(heard(), [['one', { day: 1 }]]);
  ahead.saw(room('setup', 'one', { day: 2 }));
  ahead.saw(room('setup', 'two', { day: 3 }));
  assert.deepEqual(heard(), [
    ['one', { day: 2 }],
    ['one', null],
    ['two', { day: 3 }],
  ]);
  ahead.saw(room('pick', ''));
  ahead.saw(null);
  assert.deepEqual(heard(), [['two', null]]);
});

test('a match takes over, and the next is news even if the same is dealt', () => {
  const { ahead, heard } = setup();
  ahead.saw(room('setup', 'one', { day: 1 }));
  ahead.saw(room('match', 'one'));
  assert.deepEqual(heard(), [['one', { day: 1 }]]);
  ahead.saw(room('ended', 'one'));
  assert.deepEqual(heard(), []);
  ahead.saw(room('ended', 'one', { day: 1 }));
  assert.deepEqual(heard(), [['one', { day: 1 }]]);
});

test('one still loading hears of the last that was dealt, unless the match began or they left', () => {
  const { ahead, load, heard } = setup();
  ahead.saw(room('setup', 'slow', { day: 1 }));
  ahead.saw(room('match', 'slow'));
  ahead.saw(room('setup', 'slow', { day: 2 }));
  ahead.saw(room('setup', 'slow', { day: 3 }));
  load();
  assert.deepEqual(heard(), [['slow', { day: 3 }]]);
  const other = setup();
  other.ahead.saw(room('setup', 'slow', { day: 1 }));
  other.ahead.saw(null);
  other.load();
  other.ahead.saw(room('setup', 'plain', { day: 1 }));
  other.ahead.saw(room('setup', 'unknown', { day: 1 }));
  assert.deepEqual(other.heard(), []);
});

test('a game that breaks as it hears of a match leaves the room as it was', () => {
  const { ahead, heard } = setup();
  ahead.saw(room('setup', 'broken', { day: 1 }));
  ahead.saw(room('match', 'broken'));
  ahead.saw(room('setup', 'one', { day: 2 }));
  assert.deepEqual(heard(), [['one', { day: 2 }]]);
});
