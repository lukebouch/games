import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pastedInvite, roomCode } from '../client/links.ts';

const home = 'https://games.example';
test('a bare room code keeps the seat while an invite picks one', () => {
  for (const s of ['ab3', ' AB3 ', '#Ab3', 'A B 3', 'a-b-3']) {
    assert.deepEqual(pastedInvite(s, home), { code: 'AB3' });
  }
  assert.deepEqual(pastedInvite(home + '/#ab3', home), { code: 'AB3', watching: false });
  assert.deepEqual(pastedInvite('  ' + home + '/?watch#Ab3\n', home), { code: 'AB3', watching: true });
  assert.deepEqual(pastedInvite('/index.html?watch#AB3', home), { code: 'AB3', watching: true });
});

test('neither a long code nor an unrelated link turns into a new room', () => {
  for (const s of [
    'abcd',
    '#abcd',
    'ab',
    '#A?B',
    home,
    home + '/#',
    home + '/#1234',
    home + '/admin#ABC',
    'https://elsewhere.example/#ABC',
  ]) {
    assert.equal(roomCode(s), '', s);
    assert.equal(pastedInvite(s, home), null, s);
  }
});
