import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { ID, KEEP, Journals, about } from '../server/journals.ts';

test('a journal can be read back by its id, and by nothing else', async () => {
  const j = new Journals(), id = j.keep('Paintball', 'a\nb\n');
  assert.match(id, ID); assert.match(id, /-paintball-/);
  assert.equal(await j.read(id), 'a\nb\n');
  for (const bad of ['', '../etc/passwd', id.slice(0, -1), `${id}x`, id.replace(/[0-9a-f]{20}$/, '0'.repeat(20))]) assert.equal(await j.read(bad), null);
});
test('journals are written to their directory, and only the newest are kept', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'journals-'));
  try {
    const ids = Array.from({ length: KEEP + 5 }, (_, i) => new Journals(dir).keep('g', `${i}\n`));
    for (let i = 0; i < 100 && readdirSync(dir).length !== KEEP; i++) await wait(20);
    assert.equal(readdirSync(dir).length, KEEP);
    // A server started afresh still finds it on disk.
    assert.equal(await new Journals(dir).read(ids.at(-1)!), `${KEEP + 4}\n`);
  } finally { rmSync(dir, { recursive: true }); }
});
test('lists every kept journal, newest first, with its game, time and size', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'journals-'));
  try {
    const first = new Journals(dir).keep('chess-club', 'abc'), j = new Journals(dir), second = j.keep('paintball', 'ab');
    for (let i = 0; i < 100 && readdirSync(dir).length !== 2; i++) await wait(20);
    const all = await j.list();
    assert.deepEqual(all.map(k => [k.game, k.bytes]).sort(), [['chess-club', 3], ['paintball', 2]]);
    assert.ok(all.every(k => k.at instanceof Date && Math.abs(Date.now() - +k.at) < 60_000));
    assert.ok(all.findIndex(k => k.id === second) <= all.findIndex(k => k.id === first));
    assert.equal(about('nonsense'), null);
  } finally { rmSync(dir, { recursive: true }); }
});
