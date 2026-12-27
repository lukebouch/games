// What the admin page makes of a voice call from what each page in it says.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { flow, overall, pairsOf, troubles, wayOf } from '../client/admin/call.ts';
import type { VoiceLink, VoiceState } from '../protocol.ts';

const line = (links: VoiceLink[], more: Partial<VoiceState> = {}): VoiceState => ({
  call: 1,
  mic: true,
  silent: false,
  held: false,
  relay: true,
  links,
  ...more,
});
const who = (id: number, name: string, l?: VoiceState) => ({ id, name, voice: true, muted: false, line: l });

test('a call is told by who goes through the relay, who can’t connect and who is still on the way, each pair once', () => {
  const all = [
    who(
      1,
      'Ann',
      line([
        [2, 1, 'hs', 20, 0, 1],
        [3, 1, 'sr', 60, 8, 1],
        [4, 2, '??', -1, 0, 0],
      ]),
    ),
    who(
      2,
      'Bob',
      line([
        [1, 1, 'sh', 21, 0, 0],
        [3, 0, '??', -1, 0, 0],
      ]),
    ),
    who(3, 'Cy', line([[1, 1, 'rs', 61, 0, 1]], { silent: true })),
    who(4, 'Di'),
    { ...who(5, 'Ed'), voice: false },
  ];
  assert.deepEqual(overall(all), { people: 4, links: 6, relay: 1, broken: 1 });
  assert.deepEqual(
    pairsOf(all[0], all).map(x => [x.other.name, wayOf(x)]),
    [
      ['Bob', 'Direct'],
      ['Cy', 'Relay'],
      ['Di', 'Not connected'],
    ],
  );
  assert.deepEqual(troubles(all[0], all), ['Can’t connect to Di', 'Losing sound from Cy']);
  assert.deepEqual(troubles(all[1], all), ['Nothing arriving from Ann']);
  const muted = all.map(p => (p.id === 1 ? { ...p, muted: true } : p));
  assert.deepEqual(troubles(all[1], muted), [], 'silence from someone muted is as it should be');
  assert.deepEqual(troubles(all[2], all), ['Unmuted, but their microphone picks up nothing']);
  assert.deepEqual(troubles(all[3], all), ['Their page hasn’t reported on the call yet']);
  assert.deepEqual(troubles(all[4], all), []);
  assert.equal(flow([3, 1, 'sr', 60, 8, 1]), '8% lost · 60 ms');
  assert.equal(flow([3, 1, 'hh', -1, 0, 1]), 'Clear');
});
