import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Relays } from '../server/relay.ts';

const ANSWER = {
  iceServers: [
    { urls: ['stun:stun.cloudflare.com:3478'] },
    {
      urls: [
        'turn:turn.cloudflare.com:3478?transport=udp',
        'turn:turn.cloudflare.com:3478?transport=tcp',
        'turns:turn.cloudflare.com:5349?transport=tcp',
        'turns:turn.cloudflare.com:443?transport=tcp',
      ],
      username: 'u',
      credential: 'c',
    },
  ],
};
const RELAY = {
  urls: ['turn:turn.cloudflare.com:3478?transport=udp', 'turns:turn.cloudflare.com:443?transport=tcp'],
  username: 'u',
  credential: 'c',
};

test('a relay login is renewed before it runs out, and an outage neither loses it early nor keeps it too long', async () => {
  let now = 0;
  let up = true;
  let ready = 0;
  let failed = 0;
  const waits: number[] = [];
  const asked: [string, RequestInit][] = [];
  const r = new Relays('id', 'secret', {
    ready: () => ready++,
    failed: () => failed++,
    now: () => now,
    later: (_run, ms) => {
      waits.push(ms / 1000);
    },
    get: (async (url: string, o: RequestInit) => {
      asked.push([url, o]);
      return up ? Response.json(ANSWER, { status: 201 }) : new Response('', { status: 500 });
    }) as typeof fetch,
  });
  assert.equal(r.current, undefined);
  await r.renew();
  assert.deepEqual(r.current, RELAY);
  assert.match(asked[0][0], /\/keys\/id\/credentials\/generate-ice-servers$/);
  assert.equal((asked[0][1].headers as Record<string, string>).authorization, 'Bearer secret');

  up = false;
  now = 12 * 3600_000;
  await r.renew();
  await r.renew();
  assert.deepEqual(r.current, RELAY);
  assert.deepEqual([ready, failed, waits], [1, 2, [12 * 3600, 30, 60]]);
  now = 24 * 3600_000;
  assert.equal(r.current, undefined);
  up = true;
  await r.renew();
  assert.deepEqual(r.current, RELAY);
});

test('an answer without a usable relay counts as a failure', async () => {
  for (const body of [null, {}, { iceServers: [{ urls: ['stun:x:3478'] }] }]) {
    let failed = 0;
    const r = new Relays('id', 'secret', {
      ready: () => assert.fail(),
      failed: () => failed++,
      later: () => {},
      get: (async () => Response.json(body)) as typeof fetch,
    });
    await r.renew();
    assert.deepEqual([failed, r.current], [1, undefined]);
  }
});
