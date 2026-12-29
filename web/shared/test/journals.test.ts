import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { edges } from '../history.ts';
import type { Diagnostics } from '../monitor.ts';
import { ID, KEEP, Journals, about } from '../server/journals.ts';

test('a journal can be read back by its id, and by nothing else', async () => {
  const j = new Journals();
  const id = j.keep('Paintball', 'a\nb\n');
  assert.match(id, ID);
  assert.match(id, /-paintball-/);
  assert.equal(await j.read(id), 'a\nb\n');
  for (const bad of ['', '../etc/passwd', id.slice(0, -1), `${id}x`, id.replace(/[0-9a-f]{20}$/, '0'.repeat(20))])
    assert.equal(await j.read(bad), null);
});
test('journals are written to their directory, and only the newest are kept', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'journals-'));
  try {
    const db = new Journals(dir);
    for (let i = 0; i < KEEP + 4; i++) {
      const id = '2001-01-02T03-04-05-g-' + i.toString(16).padStart(20, '0');
      writeFileSync(join(dir, id + '.jsonl'), String(i));
      if (i === 0) writeFileSync(join(dir, id + '.admin'), 'discarded');
    }
    writeFileSync(join(dir, '2000-01-01T00-00-00-g-0123456789abcdef0123.tmp'), 'interrupted');
    const id = db.keep('g', 'newest\n');
    await db.flush();
    assert.equal(readdirSync(dir).length, KEEP);
    // A server started afresh still finds it on disk.
    assert.equal(await new Journals(dir).read(id), 'newest\n');
  } finally {
    rmSync(dir, { recursive: true });
  }
});
test('lists every kept journal, newest first, with its game, time and size', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'journals-'));
  try {
    const other = new Journals(dir);
    const first = other.keep('chess-club', 'abc');
    const j = new Journals(dir);
    const second = j.keep('paintball', 'ab');
    await Promise.all([other.flush(), j.flush()]);
    const all = await j.list();
    assert.deepEqual(all.map(k => [k.game, k.bytes]).sort(), [
      ['chess-club', 3],
      ['paintball', 2],
    ]);
    assert.ok(all.every(k => k.at instanceof Date && Math.abs(Date.now() - +k.at) < 60_000));
    assert.ok(all.findIndex(k => k.id === second) <= all.findIndex(k => k.id === first));
    assert.equal(about('nonsense'), null);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

const report = (room: string): Diagnostics => {
  const place = { room, instance: '0123456789abcdef', match: 1 };
  return {
    place,
    players: [{ id: 1, name: 'Ann' }],
    seconds: 45,
    result: 'Ann won',
    build: 'test',
    samples: [
      {
        at: 250,
        peakMs: 2.4,
        ticks: 60,
        tickMs: 1.25,
        match: 1,
        players: [{ id: 1, fps: 48, rtt: 53, incoming: 20, outgoing: 800 }],
        incoming: 80,
        outgoing: 3000,
      },
    ],
    issues: [
      {
        id: '1123456789abcdef',
        at: 250,
        event: 'admin.mark',
        level: 'warn',
        message: 'Private note',
        place,
        seconds: 23,
        player: 1,
        line: 185,
      },
    ],
  };
};
test('private diagnostics survive a restart, separate from downloads, and Quick Play stays private without them', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'journals-'));
  try {
    const j = new Journals(dir);
    const text = '{"k":"match"}\n';
    const saved = report('AB3');
    const id = j.keep('paintball', text, saved);
    const quick = j.keep('paintball', text, report('quick-12'));
    assert.equal(j.version, 2);
    assert.equal(await j.read(id), text);
    assert.equal(await j.read(quick), null);
    assert.deepEqual(await j.details(id), saved);
    assert.equal((await j.list()).length, 2);
    await j.flush();
    const back = new Journals(dir);
    assert.equal(statSync(join(dir, id + '.admin')).mode & 0o777, 0o600);
    assert.equal(await back.read(quick), null);
    assert.equal(await back.read(quick, true), text);
    assert.equal(await back.read(id), text);
    assert.deepEqual(await back.details(id), saved);
    const row = (await back.list()).find(f => f.id === id)!;
    assert.equal(row.game, 'paintball');
    assert.equal(row.issues, 1);
    assert.equal(row.result, 'Ann won');
    assert.equal(row.place?.room, 'AB3');
    assert.doesNotMatch(JSON.stringify(row), /Private note/);
    rmSync(join(dir, quick + '.admin'));
    assert.equal(await back.read(quick), null);
    rmSync(join(dir, id + '.jsonl'));
    assert.equal(await back.details(id), null);
    const final = back.keep('paintball', text);
    await back.flush();
    assert.ok(!readdirSync(dir).includes(id + '.admin'));
    assert.equal(await back.read(final), text);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test('legacy logs, missing results, long headers and corrupt private files are still readable', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'journals-'));
  try {
    const j = new Journals(dir);
    const guard = { id: 1, name: 'Tony' };
    const friend = { id: 2, name: 'Kate' };
    const first = j.keep(
      'night-shift',
      JSON.stringify({ k: 'match', guard, raccoons: [friend] }) + '\n{"k":"stopped","t":70}\n',
    );
    const long = j.keep(
      'paintball',
      JSON.stringify({ k: 'match', fps: 'x'.repeat(130_000) }) +
        '\n' +
        JSON.stringify({ k: 'end', result: 'Red won', players: [guard], t: 10 }) +
        '\n{"k":"full","dropped":50}\n',
    );
    const bad = j.keep('boom-party', 'bad-line\n');
    await j.flush();
    writeFileSync(join(dir, first + '.admin'), '{"players":"invalid"}\n{}');
    const back = new Journals(dir);
    const files = await back.list();
    assert.equal(await back.details(first), null);
    assert.equal(files.length, 3);
    assert.deepEqual(files.find(f => f.id === first)?.players, [guard, friend]);
    assert.equal(files.find(f => f.id === first)?.result, 'Stopped early');
    assert.equal(files.find(f => f.id === long)?.result, 'Red won');
    assert.deepEqual(files.find(f => f.id === long)?.players, [guard]);
    assert.equal(await back.read(bad), 'bad-line\n');
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test('with no directory the latest twenty records keep their diagnostics and older ones expire together', async () => {
  const j = new Journals();
  const ids = Array.from({ length: 21 }, () => j.keep('g', 'text', report('AB3')));
  assert.equal((await j.list()).length, 20);
  assert.equal(await j.read(ids[0]), null);
  assert.equal(await j.details(ids[0]), null);
  assert.ok(await j.details(ids[1]));
});

test('failure to save private diagnostics keeps notes readable and signals that they are temporary', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'journals-'));
  try {
    const errors: unknown[] = [];
    const j = new Journals(dir, e => errors.push(e));
    const info = report('AB3');
    const id = j.keep('g', 'player log', info);
    mkdirSync(join(dir, id + '.admin')); // writing the journal succeeds, publishing its companion fails
    await j.flush();
    assert.equal(errors.length, 1);
    assert.equal(await j.read(id), 'player log');
    assert.deepEqual(await j.details(id), info);
    assert.equal((await j.list())[0].temporary, true);
    const afterRestart = new Journals(dir);
    assert.equal(await afterRestart.read(id), 'player log');
    assert.equal((await afterRestart.list())[0].issues, undefined);
    assert.equal(await afterRestart.details(id), null);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test('old companion tails and new full profiles survive cold indexing without changing player logs', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'journals-'));
  try {
    const db = new Journals(dir);
    const details = report('ABC');
    const old = db.keep('game', 'old', details);
    const profile = {
      bands: [{ players: 2, samples: 300, sum: 900, peak: 10 }],
      work: {
        simulations: 60,
        simulationMs: 10,
        roomMs: 20,
        histogram: Array<number>(edges.length + 1).fill(0),
        reconnects: 1,
        blocked: 2,
      },
    };
    profile.work.histogram[40] = 60;
    const current = db.keep('game', 'current', { ...details, profile });
    await db.flush();
    const { place, players, seconds, result } = details;
    writeFileSync(
      join(dir, old + '.admin'),
      JSON.stringify({ place, players, seconds, result, issues: 1 }) + '\n' + JSON.stringify(details),
    );
    const back = new Journals(dir);
    const rows = await back.list();
    assert.deepEqual(rows.find(f => f.id === old)?.profile?.bands, [{ players: 1, samples: 1, sum: 3000, peak: 3000 }]);
    assert.deepEqual(rows.find(f => f.id === current)?.profile, profile);
    assert.deepEqual((await back.details(current))?.profile, profile);
    assert.equal(await back.read(current), 'current');
  } finally {
    rmSync(dir, { recursive: true });
  }
});
