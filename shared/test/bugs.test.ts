import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { BUG_ID, Bugs, KEEP, audioOf, pictureOf, readForm } from '../server/bugs.ts';
import { web } from '../server/web.ts';

const PNG = `data:image/png;base64,${Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]).toString('base64')}`;
const M4A = `data:audio/mp4;codecs=mp4a.40.2;base64,${Buffer.from([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 1]).toString('base64')}`;
const WEBM = `data:audio/webm;codecs=opus;base64,${Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 1]).toString('base64')}`;
const form = { text: 'The ball went through the wall', build: 'abc', facts: { screen: 'game', room: 'ABC', game: 'paintball', match: 2 } };
const about = { ua: 'Firefox', who: 'someone' };
/** Until the directory has held `n` files for a while, as writes and pruning go on after keeping. */
const settle = async (dir: string, n: number) => { for (let i = 0, same = 0; i < 200 && same < 5; i++) { same = readdirSync(dir).length === n ? same + 1 : 0; await wait(20); } };

test('only a real picture is taken, judged by its bytes', () => {
  assert.equal(pictureOf(PNG)?.kind, 'png');
  assert.equal(pictureOf(PNG.replace('image/png', 'image/jpeg'))?.kind, 'png');
  for (const bad of [undefined, '', 'data:image/svg+xml;base64,PHN2Zz4=', `data:image/png;base64,${Buffer.from('<html>').toString('base64')}`, 'https://example.com/a.png'])
    assert.equal(pictureOf(bad), null);
  assert.equal(audioOf(M4A)?.kind, 'mp4'); assert.equal(audioOf(WEBM)?.kind, 'webm');
  assert.equal(audioOf(WEBM.replace('audio/webm', 'text/html')), null); assert.equal(audioOf(PNG.replace('image/png', 'audio/webm')), null);
});

test('a report is read only if it says something, and a room code only if it is one', () => {
  assert.equal(readForm({ ...form, text: '   ' }), null);
  assert.equal(readForm({ ...form, text: '', audio: WEBM })?.text, '');
  assert.equal(readForm({ ...form, facts: Object.fromEntries(Array.from({ length: 41 }, (_, i) => [`k${i}`, i])) }), null);
  assert.equal(readForm({ ...form, facts: { room: '../x' } })?.facts.room, undefined);
  assert.equal(readForm(form)?.facts.room, 'ABC');
});

test('a bug is kept with its picture, and gets its match\'s journal once the match is over', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bugs-'));
  try {
    const b = new Bugs(dir), id = b.keep({ ...readForm(form)!, ...about }, { picture: pictureOf(PNG), audio: audioOf(WEBM), during: { room: 'ABC', match: 2 } });
    assert.match(id, BUG_ID);
    await settle(dir, 3);
    b.matched('ABC', 1, 'earlier-match');
    b.matched('ABC', 2, 'the-journal');
    await wait(50);
    // Read afresh from the directory, as after a restart.
    const again = new Bugs(dir), bug = await again.read(id);
    assert.equal(bug?.text, form.text); assert.equal(bug?.journal, 'the-journal'); assert.equal(bug?.picture, 'png');
    assert.deepEqual((await again.file(id, 'picture'))?.bytes, pictureOf(PNG)!.bytes);
    assert.equal((await again.file(id, 'audio'))?.type, 'audio/webm');
    assert.deepEqual((await again.list()).map(k => k.id), [id]);
    for (const bad of ['', '../etc/passwd', `${id}x`]) assert.equal(await again.read(bad), null);
    await again.remove(id);
    assert.deepEqual(readdirSync(dir), []);
  } finally { rmSync(dir, { recursive: true }); }
});

test('only the newest bugs are kept, pictures and all', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bugs-'));
  try {
    for (let i = 0; i < KEEP + 3; i++) new Bugs(dir, () => {}).keep({ ...readForm(form)!, ...about }, { picture: pictureOf(PNG) });
    await settle(dir, KEEP * 2);
    assert.equal(readdirSync(dir).filter(f => f.endsWith('.json')).length, KEEP);
    assert.equal(readdirSync(dir).filter(f => f.endsWith('.png')).length, KEEP);
  } finally { rmSync(dir, { recursive: true }); }
});

test('bugs are sent to the server, and shown and deleted on the admin page', async () => {
  const bugs = new Bugs();
  let taken = 0;
  const http = await web(new URL('file:///nowhere/'), undefined, () => {}, undefined, {
    password: 'hunter2', games: [{ id: 'paintball', name: 'Paintball' }], list: async () => [], read: async () => null, visitor: () => 'someone', bugs,
  }, undefined, raw => {
    const f = readForm(raw);
    if (!f) return { code: 400, text: 'That report couldn’t be read.' };
    if (++taken > 1) return { code: 429, text: 'Too many reports.' };
    bugs.keep({ ...f, ...about }, { picture: pictureOf(f.picture), audio: audioOf(f.audio) });
    return null;
  });
  http.listen(0); await once(http, 'listening');
  const base = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
  const go = (path: string, init: RequestInit = {}) => fetch(base + path, { redirect: 'manual', ...init });
  const post = (body: unknown) => go('/bugs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  try {
    assert.equal((await post({ text: '' })).status, 400);
    assert.equal((await post({ ...form, text: '<b>broke</b>', picture: PNG, audio: M4A, name: 'Sam' })).status, 204);
    assert.equal((await post(form)).status, 429);
    // Refused as soon as it says how long it is, which may be before it is all sent.
    assert.equal(await post({ ...form, picture: 'x'.repeat(5_000_000) }).then(r => r.status, () => 413), 413);
    const [bug] = await bugs.list();
    assert.equal((await go('/admin/bugs')).headers.get('location'), '/admin');
    assert.equal((await go(`/admin/bugs/${bug.id}/picture`)).headers.get('location'), '/admin');
    const cookie = (await go('/admin/login', { method: 'POST', body: new URLSearchParams({ password: 'hunter2' }) })).headers.get('set-cookie')!.split(';')[0], headers = { cookie };
    assert.match(await (await go('/admin', { headers })).text(), /Bugs \(1\)/);
    const list = await (await go('/admin/bugs', { headers })).text();
    assert.match(list, /&#60;b&#62;broke/); assert.doesNotMatch(list, /<b>broke/);
    assert.match(await (await go(`/admin/bugs/${bug.id}`, { headers })).text(), /Sam/);
    const pic = await go(`/admin/bugs/${bug.id}/picture`, { headers });
    assert.equal(pic.headers.get('content-type'), 'image/png');
    assert.equal((await go(`/admin/bugs/${bug.id}/audio`, { headers })).headers.get('content-type'), 'audio/mp4');
    assert.equal((await go(`/admin/bugs/${bug.id}/delete`, { method: 'POST', headers })).status, 303);
    assert.equal((await bugs.list()).length, 0);
    assert.equal((await go(`/admin/bugs/${bug.id}`, { headers })).status, 404);
  } finally { http.close(); http.closeAllConnections(); }
});
