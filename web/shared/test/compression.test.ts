// What a page and the server send each other is compressed if the page asks for it, and as long as the server has it to
// spare. Everyone else is served as if there were no such thing.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { get } from 'node:http';
import type { Socket } from 'node:net';
import { constants, deflateRawSync } from 'node:zlib';
import { MAX_SIGNAL, SMALL } from '../protocol.ts';
import { MOST } from '../server/guest.ts';
import { compressedIn } from '../server/limits.ts';
import { join, play, test, using, watch } from './serving.ts';

const ON = { env: { MOST_COMPRESSED: '16' } };
/** What Safari and Firefox offer. Chrome's says that it may be given a window as well. */
const OFFER = 'permessage-deflate';
const CHROME = 'permessage-deflate; client_max_window_bits';
/** Asks for a WebSocket as a browser does. Gives the answer, and the connection. */
async function upgrade(port: number, path: string, extensions?: string) {
  const asked = get({
    port,
    path,
    headers: {
      Connection: 'Upgrade',
      Upgrade: 'websocket',
      'Sec-WebSocket-Version': 13,
      'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==',
      ...(extensions && { 'Sec-WebSocket-Extensions': extensions }),
    },
  });
  const [answer, socket] = (await once(asked, 'upgrade')) as [{ headers: Record<string, string> }, Socket];
  return { extensions: answer.headers['sec-websocket-extensions'], socket };
}
/** A text message, compressed, as it goes over the wire from a browser, whose mask here changes nothing. */
function packed(text: string) {
  const data = deflateRawSync(text, { finishFlush: constants.Z_SYNC_FLUSH }).subarray(0, -4);
  const head = Buffer.from([0xc1, 0xfe, 0, 0, 0, 0, 0, 0]);
  head.writeUInt16BE(data.length, 2);
  return Buffer.concat([head, data]);
}

/** What the server takes of an offer there. */
async function taken(port: number, path: string, offer?: string) {
  const { extensions, socket } = await upgrade(port, path, offer);
  socket.destroy();
  await once(socket, 'close');
  return extensions;
}

test('only a page that asks for it is compressed, and only if its browser can', { timeout: 20_000 }, async () => {
  await using(ON, async ({ port }) => {
    for (const offer of [CHROME, OFFER, undefined])
      for (const path of ['/ws', '/', '/ws?check']) assert.equal(await taken(port, path, offer), undefined);
    // Without a window's size, which Safari and Firefox refuse.
    assert.equal(await taken(port, SMALL, CHROME), OFFER);
    assert.equal(await taken(port, SMALL, OFFER), OFFER);
    assert.equal(await taken(port, SMALL), undefined);
    assert.equal(await taken(port, SMALL + '&room=ABC', OFFER), OFFER);
  });
});

test(
  'no more are compressed at once than may be, and MOST_COMPRESSED=0 turns it off',
  { timeout: 20_000 },
  async () => {
    await using({ env: { MOST_COMPRESSED: '1' } }, async ({ go, port }) => {
      const ann = await go(join('Ann', 'AAA'), SMALL);
      await ann.next('joined');
      const bob = await go(join('Bob', 'AAA'), SMALL);
      assert.deepEqual([ann.ws.extensions, bob.ws.extensions], [OFFER, '']);
      await play(ann);
      await bob.next('v'); // and is served as ever
      ann.ws.close();
      await ann.closed;
      for (let i = 0; (await taken(port, SMALL, OFFER)) !== OFFER; i++) assert.ok(i < 20);
    });
    await using({ env: { MOST_COMPRESSED: '0' } }, async ({ go }) => {
      const ann = await go(join('Ann', 'AAA'), SMALL);
      assert.equal(ann.ws.extensions, '');
      await play(ann);
    });
    assert.deepEqual([compressedIn('', 2), compressedIn(' ', 2), compressedIn('', 0)], [16, 16, 0]);
    for (const [text, n] of Object.entries({ '0': 0, '7': 7, '-1': 0, '1.5': 0, off: 0 }))
      assert.deepEqual([compressedIn(text, 0), compressedIn(text, 2)], [n, n]);
  },
);

test('a page moves to a compressed connection without ever being gone', { timeout: 30_000 }, async () => {
  await using(ON, async ({ go }) => {
    const ann = await go(join('Ann', 'AAA'));
    const { id, token } = await ann.next('joined', 0);
    const bob = await go(join('Bob', 'AAA'));
    await bob.next('joined', 0);
    await play(ann);
    await bob.next('v');
    const views = (c: typeof ann) => c.all.filter(m => m.t === 'view' || m.t === 'v');
    const again = { ...join('Ann', 'AAA'), token, back: true };

    const small = await go(again, SMALL);
    assert.equal((await small.next('joined', 0)).id, id);
    await small.next(() => views(small).length > 20, 0);
    assert.equal(views(small)[0].t, 'view');
    assert.equal(await ann.closed, 4001);
    const rooms = bob.all.filter(m => m.t === 'room');
    assert.ok(rooms.every(m => m.room.players.every((p: any) => p.connected)));
    // Both hear the same from here on, one compressed and one not.
    const fan = await go(watch('AAA'), SMALL);
    const plain = await go(watch('AAA'));
    assert.deepEqual([fan.ws.extensions, plain.ws.extensions], [OFFER, '']);
    const told = (c: typeof ann) => views(c).filter(m => m.t === 'v');
    for (const c of [fan, plain]) await c.next(() => told(c).length > 40, 0);
    const from = told(fan).findIndex(m => JSON.stringify(m) === JSON.stringify(told(plain)[0]));
    const shared = Math.min(30, told(fan).length - from);
    assert.ok(from >= 0 && shared > 10);
    assert.deepEqual(told(fan).slice(from, from + shared), told(plain).slice(0, shared));

    // And once more after the network blinked.
    small.ws.terminate();
    const back = await go(again, SMALL);
    assert.equal(back.ws.extensions, OFFER);
    await back.next('v', 0);
    assert.equal(views(back)[0].t, 'view');
  });
});

test('a small message that unpacks into more than one may hold is refused', { timeout: 20_000 }, async () => {
  // Part of a call, which is the only kind the server takes at any length that gets to it.
  const signal = JSON.stringify({ t: 'signal', to: 1, call: 1, mine: 1, data: '' });
  const most = MAX_SIGNAL + MOST;
  await using(ON, async ({ go, port, child }) => {
    const host = await go(join('Host', 'AAA'));
    await play(host);
    for (const size of [most, most + 1, 50_000_000]) {
      const { socket } = await upgrade(port, SMALL, OFFER);
      socket.on('error', () => {});
      const heard = once(socket, 'data') as Promise<[Buffer]>;
      const message = packed(signal.padEnd(size));
      assert.ok(message.length < size / 50);
      socket.write(message);
      if (size === most) socket.write(packed(JSON.stringify(watch('BBB'))));
      const [answer] = await heard;
      // Either it hears what came of its next, that it waits for the room, or that this one was too big.
      if (size === most) assert.equal(answer[0], 0xc1);
      else assert.deepEqual([answer[0], answer.readUInt16BE(2)], [0x88, 1009]);
      socket.destroy();
    }
    assert.equal(child.exitCode, null);
    await host.next('v');
  });
});
